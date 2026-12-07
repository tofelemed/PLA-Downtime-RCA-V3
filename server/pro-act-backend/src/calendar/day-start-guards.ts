import { UnprocessableEntityException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import {
  dayStartConflicts,
  plantClockConflict,
  ScopedDayStart,
  WrittenDayStart,
} from '../domain/calendar/day-start-conflicts';
import { normalizeTime } from '../domain/calendar/wall-clock';
import { PlantClock } from '../domain/time/plant-clock';
import { invalid } from './calendar-errors';
import {
  differsFromSite,
  differsFromUnitCalendars,
} from './day-start-refusals';

/** The calendar version a create, update or publish writes: where it applies, its span and its day start. */
export interface DayStartInput {
  tenantId: string;
  siteId: string;
  /** null = a site calendar */
  unitId: string | null;
  effectiveFrom: string;
  /** exclusive; null = open-ended */
  effectiveTo: string | null;
  dayStart: string;
}

interface VersionRow {
  site_id: string;
  unit_id: string | null;
  version: number;
  effective_from: string;
  effective_to: string | null;
  day_start: string;
}

// every published version of the plant, dates and day start as text (A12)
const PUBLISHED_SQL = `SELECT v."site_id", v."unit_id", v."version",
       to_char(v."effective_from"::timestamp, 'YYYY-MM-DD') AS "effective_from",
       to_char(v."effective_to"::timestamp, 'YYYY-MM-DD') AS "effective_to",
       to_char(v."operational_day_start", 'HH24:MI') AS "day_start"
  FROM "calendar_versions" v
 WHERE v."tenant_id" = $1 AND v."state" = 'published'`;

const DEFAULT_SITE_SQL = `SELECT "id" FROM "sites" WHERE "tenant_id" = $1 AND "is_default"`;

/**
 * The day start a version takes when it names none (Task 1.5): the plant clock's on its effective date, i.e.
 * the site calendar version in force then. A plant without a published site calendar has none to give:
 * 422 OPERATIONAL_DAY_START_REQUIRED (its first calendar names the day start).
 */
export function dayStartOrDefault(
  given: string | undefined,
  at: { clock: PlantClock; effectiveFrom: string; siteId: string },
): string {
  if (given !== undefined) return normalizeTime(given);
  if (!at.clock.hasCalendar()) {
    throw new UnprocessableEntityException({
      code: 'OPERATIONAL_DAY_START_REQUIRED',
      message:
        'the plant has no published calendar yet, so its first calendar must name operationalDayStart',
      details: { siteId: at.siteId },
    });
  }
  return at.clock.dayStartOn(at.effectiveFrom).dayStart;
}

/**
 * Serialises the calendar writes of one plant (create, update, publish) until the transaction ends, so two
 * writes that disagree cannot both pass the day-start check. Taken before any row lock.
 */
export async function lockPlantCalendars(
  manager: EntityManager,
  tenantId: string,
): Promise<void> {
  await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [
    `calendar_day_start:${tenantId}`,
  ]);
}

/**
 * Decision 5 (one production day per plant, owned by the calendar version in force) at the write boundary,
 * over the whole span `[effectiveFrom, effectiveTo)` of the version written (Task 1.5 fix round 1, T05): every
 * published version of another scope that wins resolution on a date of the span — the calendars of every site,
 * every unit override — has the same day start, and so does the plant clock (the default site's calendar, with
 * its borrowed day start before the first version or in a gap). A site calendar in the way is 422
 * DAY_START_DIFFERS_FROM_SITE (`details.siteId` = the written version's site), unit calendars 422
 * DAY_START_DIFFERS_FROM_UNIT_OVERRIDE (`details.unitIds`, `details.units`). A unit override or another site's
 * calendar before the plant has a published site calendar is 422 NO_PUBLISHED_CALENDAR. Everything is read
 * under the plant's calendar lock, so it is never older than the write it checks.
 */
export async function assertDayStartConsistent(
  manager: EntityManager,
  input: DayStartInput,
): Promise<void> {
  await lockPlantCalendars(manager, input.tenantId);
  const defaultSiteId = await defaultSiteOf(manager, input.tenantId);
  const published = (
    await manager.query<VersionRow[]>(PUBLISHED_SQL, [input.tenantId])
  ).map(toScoped);
  const plant = published.filter(
    (v) => v.unitId === null && v.siteId === defaultSiteId,
  );
  const ownsClock = input.unitId === null && input.siteId === defaultSiteId;
  if (!ownsClock && plant.length === 0) throw noPlantCalendar();
  const written = writtenOf(input);
  const conflicts = dayStartConflicts(published, written);
  const sites = conflicts.filter((version) => version.unitId === null);
  const borrowed = ownsClock ? null : plantClockConflict(plant, written);
  if (borrowed && !sites.includes(borrowed)) sites.unshift(borrowed);
  if (sites.length > 0) throw await differsFromSite(manager, input, sites);
  if (conflicts.length > 0) {
    throw await differsFromUnitCalendars(manager, input, conflicts);
  }
}

const noPlantCalendar = () =>
  invalid(
    'NO_PUBLISHED_CALENDAR',
    'publish the plant’s site calendar first: it names the production day that unit calendars and other sites follow',
  );

async function defaultSiteOf(
  manager: EntityManager,
  tenantId: string,
): Promise<string | null> {
  const [row] = await manager.query<Array<{ id: string }>>(DEFAULT_SITE_SQL, [
    tenantId,
  ]);
  return row?.id ?? null;
}

const scopeKeyOf = (siteId: string, unitId: string | null) =>
  unitId === null ? `site:${siteId}` : `unit:${unitId}`;

const writtenOf = (input: DayStartInput): WrittenDayStart => ({
  scopeKey: scopeKeyOf(input.siteId, input.unitId),
  effectiveFrom: input.effectiveFrom,
  effectiveTo: input.effectiveTo,
  dayStart: input.dayStart,
});

const toScoped = (row: VersionRow): ScopedDayStart => ({
  scopeKey: scopeKeyOf(row.site_id, row.unit_id),
  siteId: row.site_id,
  unitId: row.unit_id,
  version: row.version,
  effectiveFrom: row.effective_from,
  effectiveTo: row.effective_to,
  dayStart: row.day_start,
});
