import { EntityManager } from 'typeorm';
import type { PeriodGrain } from '../../domain/cadence/period-grain';
import { DatePeriod, firstMatchedPeriod } from '../../periods/date-periods';

/**
 * The accounting period an event belongs to (Task 13 "View accounting"): the first period it overlaps; a declared
 * production loss links to the period it is matched to (I10: unit, production date and shift).
 */
export interface EventAccountingPeriodView {
  periodId: string;
  utcStart: string;
  utcEnd: string;
  localDate: string;
  shiftName: string | null;
}

/**
 * Per listed event, the earliest production period of its unit it overlaps (half-open; an open event runs to
 * now) — the period whose statement the event page links to. Excluded periods (`is_excluded`) are skipped:
 * they are never accounted, so "View accounting" never lands on one. One query per page, served by
 * `UQ_production_periods_unit_start`.
 */
const PERIOD_SQL = `SELECT DISTINCT ON (e."id") e."id" AS "eventId", p."id" AS "periodId",
       p."utc_start" AS "utcStart", p."utc_end" AS "utcEnd", p."local_date"::text AS "localDate", p."shift_name" AS "shiftName"
  FROM "production_events" e
  JOIN "current_production_periods" p
    ON p."tenant_id" = e."tenant_id" AND p."unit_id" = e."unit_id"
   AND p."utc_start" < COALESCE(e."end_time", now()) AND p."utc_end" > e."start_time"
   AND p."is_excluded" = false
 WHERE e."tenant_id" = $1 AND e."id" = ANY($2::uuid[])
 ORDER BY e."id", p."utc_start"`;

/**
 * The declared production losses of the page with every current period of their unit and production date
 * (IDX_production_periods_tenant_date), by event then start.
 */
const DECLARED_SQL = `SELECT e."id" AS "eventId", to_char(e."production_date", 'YYYY-MM-DD') AS "productionDate",
       e."shift_name" AS "eventShift", e."start_time" AS "eventStart", e."end_time" AS "eventEnd",
       p."id" AS "periodId", p."utc_start" AS "utcStart", p."utc_end" AS "utcEnd",
       to_char(p."local_date", 'YYYY-MM-DD') AS "localDate", p."shift_name" AS "shiftName", p."grain",
       p."is_excluded" AS "isExcluded"
  FROM "production_events" e
  JOIN "current_production_periods" p
    ON p."tenant_id" = e."tenant_id" AND p."unit_id" = e."unit_id" AND p."local_date" = e."production_date"
 WHERE e."tenant_id" = $1 AND e."id" = ANY($2::uuid[])
   AND e."declared_figures" IS NOT NULL AND e."physical_type" = 'production_loss'
 ORDER BY e."id", p."utc_start"`;

interface DeclaredRow {
  eventId: string;
  productionDate: string;
  eventShift: string | null;
  eventStart: Date;
  eventEnd: Date | null;
  periodId: string;
  utcStart: Date;
  utcEnd: Date;
  localDate: string;
  shiftName: string | null;
  grain: PeriodGrain;
  isExcluded: boolean;
}

interface PeriodRow {
  eventId: string;
  periodId: string;
  utcStart: Date;
  utcEnd: Date;
  localDate: string;
  shiftName: string | null;
}

/** The accounting period of each event (null when no period covers it yet). */
export async function accountingPeriodsOf(
  manager: EntityManager,
  tenantId: string,
  eventIds: readonly string[],
): Promise<Map<string, EventAccountingPeriodView>> {
  if (eventIds.length === 0) return new Map();
  const rows = await manager.query<PeriodRow[]>(PERIOD_SQL, [
    tenantId,
    eventIds,
  ]);
  const periods = new Map(rows.map((row) => [row.eventId, viewOf(row)]));
  const declared = await manager.query<DeclaredRow[]>(DECLARED_SQL, [
    tenantId,
    eventIds,
  ]);
  for (const [eventId, matched] of matchedPeriods(declared)) {
    periods.set(eventId, matched);
  }
  return periods;
}

function viewOf(
  row: Pick<
    PeriodRow,
    'periodId' | 'utcStart' | 'utcEnd' | 'localDate' | 'shiftName'
  >,
): EventAccountingPeriodView {
  return {
    periodId: row.periodId,
    utcStart: new Date(row.utcStart).toISOString(),
    utcEnd: new Date(row.utcEnd).toISOString(),
    localDate: row.localDate,
    shiftName: row.shiftName,
  };
}

/** Per declared event, its matched period when that period is accounted (not excluded). */
function matchedPeriods(
  rows: readonly DeclaredRow[],
): Map<string, EventAccountingPeriodView> {
  const byEvent = new Map<string, DeclaredRow[]>();
  for (const row of rows) {
    byEvent.set(row.eventId, [...(byEvent.get(row.eventId) ?? []), row]);
  }
  const views = new Map<string, EventAccountingPeriodView>();
  for (const [eventId, ofEvent] of byEvent) {
    const first = ofEvent[0];
    const periods = ofEvent.map(
      (row): DatePeriod => ({
        id: row.periodId,
        localDate: row.localDate,
        shiftName: row.shiftName,
        grain: row.grain,
        isExcluded: row.isExcluded,
        window: { start: new Date(row.utcStart), end: new Date(row.utcEnd) },
      }),
    );
    const matched = firstMatchedPeriod(
      {
        productionDate: first.productionDate,
        shiftName: first.eventShift,
        start: new Date(first.eventStart),
        end: first.eventEnd ? new Date(first.eventEnd) : null,
      },
      periods,
    );
    if (!matched || matched.isExcluded) continue;
    const row = ofEvent.find((r) => r.periodId === matched.id) ?? first;
    views.set(eventId, viewOf(row));
  }
  return views;
}
