import { UnprocessableEntityException } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { ScopedDayStart } from '../domain/calendar/day-start-conflicts';

/** Where a refused version applies and what it asked for (the fields of `DayStartInput` the refusal names). */
interface Written {
  tenantId: string;
  siteId: string;
  unitId: string | null;
  effectiveFrom: string;
  dayStart: string;
}

/** At most this many conflicting calendars are named in a message (the rest are counted). */
const NAMED = 2;

const later = (a: string, b: string) => (a > b ? a : b);

/** The first date of the written span on which `version` applies. */
const fromOf = (version: ScopedDayStart, written: Written) =>
  later(version.effectiveFrom, written.effectiveFrom);

function listed(labels: readonly string[]): string {
  const named = labels.slice(0, NAMED).join(', ');
  const more = labels.length - NAMED;
  return more > 0 ? `${named} and ${more} more` : named;
}

async function siteNames(
  manager: EntityManager,
  written: Written,
  ids: readonly string[],
): Promise<Map<string, string>> {
  const rows = await manager.query<Array<{ id: string; name: string }>>(
    `SELECT "id", "name" FROM "sites" WHERE "tenant_id" = $1 AND "id" = ANY($2::uuid[])`,
    [written.tenantId, [...ids]],
  );
  return new Map(rows.map((row) => [row.id, row.name]));
}

async function unitLabels(
  manager: EntityManager,
  written: Written,
  ids: readonly string[],
): Promise<Map<string, { code: string; name: string }>> {
  const rows = await manager.query<
    Array<{ id: string; code: string; name: string }>
  >(
    `SELECT "id", "code", "name" FROM "units" WHERE "tenant_id" = $1 AND "id" = ANY($2::uuid[])`,
    [written.tenantId, [...ids]],
  );
  return new Map(
    rows.map((row) => [row.id, { code: row.code, name: row.name }]),
  );
}

/**
 * 422 DAY_START_DIFFERS_FROM_SITE: a site calendar (of this or another site) starts the production day at
 * another time on the span. Names the site and its day start; `details.siteId` is the written version's site.
 */
export async function differsFromSite(
  manager: EntityManager,
  written: Written,
  sites: readonly ScopedDayStart[],
): Promise<UnprocessableEntityException> {
  const names = await siteNames(
    manager,
    written,
    sites.map((v) => v.siteId),
  );
  const facts = sites.map((v) => ({
    siteId: v.siteId,
    name: names.get(v.siteId) ?? 'another site',
    dayStart: v.dayStart,
    from: fromOf(v, written),
  }));
  const [first] = facts;
  const rule =
    written.unitId === null
      ? 'One production day per plant'
      : 'A unit calendar starts its day with the site';
  return new UnprocessableEntityException({
    code: 'DAY_START_DIFFERS_FROM_SITE',
    message: `the site calendar of ${first.name} starts the production day at ${first.dayStart} from ${first.from}, not ${written.dayStart}. ${rule}: use ${first.dayStart}`,
    details: { siteId: written.siteId, dayStart: first.dayStart, sites: facts },
  });
}

/**
 * 422 DAY_START_DIFFERS_FROM_UNIT_OVERRIDE: unit calendars in force on the span start the production day at
 * another time. Names each unit (name and code) with its day start and says what can be done today; ending a
 * unit calendar arrives with Task 7.2.
 */
export async function differsFromUnitCalendars(
  manager: EntityManager,
  written: Written,
  overrides: readonly ScopedDayStart[],
): Promise<UnprocessableEntityException> {
  const unitIds = [...new Set(overrides.map((v) => v.unitId ?? ''))].sort();
  const labels = await unitLabels(manager, written, unitIds);
  const units = unitIds.map((unitId) => {
    const version = overrides.find((v) => v.unitId === unitId);
    const label = labels.get(unitId) ?? { code: '', name: 'a unit' };
    return { unitId, ...label, dayStart: version?.dayStart ?? '' };
  });
  const from = overrides.map((v) => fromOf(v, written)).sort()[0];
  const named = listed(
    units.map(
      (u) => `${u.name}${u.code ? ` (${u.code})` : ''} at ${u.dayStart}`,
    ),
  );
  const remedy =
    written.unitId === null
      ? 'end this site calendar before they apply (a unit calendar cannot be ended yet)'
      : 'give those units a version at the site’s day start first';
  return new UnprocessableEntityException({
    code: 'DAY_START_DIFFERS_FROM_UNIT_OVERRIDE',
    message: `unit calendars start the production day at another time from ${from}: ${named}. One production day per plant: ${remedy}`,
    details: { unitIds, units },
  });
}
