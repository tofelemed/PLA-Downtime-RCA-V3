import { UnprocessableEntityException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { normalizeTime } from '../domain/calendar/wall-clock';
import {
  DatedVersion,
  winsOnOrAfter,
} from '../domain/calendar/override-in-force';
import {
  DayStartVersion,
  resolveDayStart,
} from '../domain/time/day-start-resolution';
import { PlantClock } from '../domain/time/plant-clock';
import { asPlantClockUnprocessable } from './plant-clock.service';

/** The calendar version a create, update or publish writes: where it applies, from when, and its day start. */
export interface DayStartInput {
  tenantId: string;
  siteId: string;
  /** null = a site calendar */
  unitId: string | null;
  effectiveFrom: string;
  dayStart: string;
}

interface VersionRow {
  id: string;
  unit_id: string | null;
  version: number;
  effective_from: string;
  effective_to: string | null;
  day_start: string;
}

type DatedDayStart = DatedVersion & { unitId: string; dayStart: string };

// published versions of one site (site calendar or unit overrides), dates and day start as text (A12)
const PUBLISHED_SQL = `SELECT v."id", v."unit_id", v."version",
       to_char(v."effective_from"::timestamp, 'YYYY-MM-DD') AS "effective_from",
       to_char(v."effective_to"::timestamp, 'YYYY-MM-DD') AS "effective_to",
       to_char(v."operational_day_start", 'HH24:MI') AS "day_start"
  FROM "calendar_versions" v
 WHERE v."tenant_id" = $1 AND v."site_id" = $2 AND v."state" = 'published'
   AND (v."unit_id" IS NULL) = $3`;

const SITE_IS_DEFAULT_SQL = `SELECT "is_default" FROM "sites" WHERE "id" = $1 AND "tenant_id" = $2`;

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
 * Decision 5 (one production day per plant, owned by the calendar version in force) at the write boundary:
 * 1. a unit override starts its day when its site does on `effectiveFrom` → else 422 DAY_START_DIFFERS_FROM_SITE;
 * 2. a version of a non-default site starts its day when the plant clock does → else 422
 *    DAY_START_DIFFERS_FROM_SITE with `details.siteId` (A18c);
 * 3. a site version agrees with every unit override that wins resolution on a date on or after `effectiveFrom`
 *    → else 422 DAY_START_DIFFERS_FROM_UNIT_OVERRIDE with `details.unitIds`.
 * A comparison that needs the plant's site calendar before it has one is 422 NO_PUBLISHED_CALENDAR.
 */
export async function assertDayStartConsistent(
  manager: EntityManager,
  input: DayStartInput,
  clock: PlantClock,
): Promise<void> {
  if (input.unitId !== null) {
    await assertOverrideFollowsSite(manager, input, clock);
    return;
  }
  if (!(await isDefaultSite(manager, input))) {
    await assertSiteFollowsPlant(input, clock);
  }
  await assertSiteAgreesWithOverrides(manager, input);
}

async function publishedRows(
  manager: EntityManager,
  input: DayStartInput,
  siteCalendars: boolean,
): Promise<VersionRow[]> {
  return manager.query<VersionRow[]>(PUBLISHED_SQL, [
    input.tenantId,
    input.siteId,
    siteCalendars,
  ]);
}

async function isDefaultSite(
  manager: EntityManager,
  input: DayStartInput,
): Promise<boolean> {
  const [row] = await manager.query<Array<{ is_default: boolean }>>(
    SITE_IS_DEFAULT_SQL,
    [input.siteId, input.tenantId],
  );
  return row?.is_default === true;
}

const toDayStartVersion = (row: VersionRow): DayStartVersion => ({
  calendarVersionId: row.id,
  version: row.version,
  effectiveFrom: row.effective_from,
  effectiveTo: row.effective_to,
  dayStart: row.day_start,
});

/** Guard 1: the site's day start on `effectiveFrom` (its own site calendar, else the plant clock's). */
async function assertOverrideFollowsSite(
  manager: EntityManager,
  input: DayStartInput,
  clock: PlantClock,
): Promise<void> {
  const own = (await publishedRows(manager, input, true)).map(
    toDayStartVersion,
  );
  const site = await asPlantClockUnprocessable(() =>
    own.length > 0
      ? resolveDayStart(own, input.effectiveFrom)
      : clock.dayStartOn(input.effectiveFrom),
  );
  if (site.dayStart === input.dayStart) return;
  throw differsFromSite(input, site.dayStart, 'a unit calendar');
}

/** Guard 2: a non-default site has the plant's production day (the plant clock reads the default site). */
async function assertSiteFollowsPlant(
  input: DayStartInput,
  clock: PlantClock,
): Promise<void> {
  const plant = await asPlantClockUnprocessable(() =>
    clock.dayStartOn(input.effectiveFrom),
  );
  if (plant.dayStart === input.dayStart) return;
  throw differsFromSite(input, plant.dayStart, 'the calendar of this site');
}

function differsFromSite(
  input: DayStartInput,
  owner: string,
  what: string,
): UnprocessableEntityException {
  return new UnprocessableEntityException({
    code: 'DAY_START_DIFFERS_FROM_SITE',
    message: `${what} starts its production day with the plant's site calendar: ${owner} on ${input.effectiveFrom}, not ${input.dayStart}`,
    details: { siteId: input.siteId, dayStart: owner },
  });
}

/** Guard 3: the units whose winning override on some date on or after `effectiveFrom` has another day start. */
async function assertSiteAgreesWithOverrides(
  manager: EntityManager,
  input: DayStartInput,
): Promise<void> {
  const overrides: DatedDayStart[] = (
    await publishedRows(manager, input, false)
  ).map((row) => ({
    unitId: row.unit_id ?? '',
    version: row.version,
    effectiveFrom: row.effective_from,
    effectiveTo: row.effective_to,
    dayStart: row.day_start,
  }));
  const unitIds = disagreeingUnits(overrides, input);
  if (unitIds.length === 0) return;
  throw new UnprocessableEntityException({
    code: 'DAY_START_DIFFERS_FROM_UNIT_OVERRIDE',
    message: `the site calendar must start its production day when the unit calendars in force from ${input.effectiveFrom} do; ${unitIds.length} unit(s) start at another time`,
    details: { unitIds },
  });
}

function disagreeingUnits(
  overrides: readonly DatedDayStart[],
  input: DayStartInput,
): string[] {
  const units = new Set<string>();
  for (const override of overrides) {
    if (override.dayStart === input.dayStart) continue;
    const scope = overrides.filter((o) => o.unitId === override.unitId);
    if (winsOnOrAfter(override, scope, input.effectiveFrom)) {
      units.add(override.unitId);
    }
  }
  return [...units].sort();
}
