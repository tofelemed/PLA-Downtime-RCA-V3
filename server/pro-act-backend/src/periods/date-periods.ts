import { EntityManager } from 'typeorm';
import type { PeriodGrain } from '../domain/cadence/period-grain';
import {
  declaredMatch,
  DeclaredEventKey,
} from '../domain/accounting/declared-match';
import type { BoundedInterval } from '../domain/time/interval-algebra';

/** A current production period of a unit's operational date. */
export interface DatePeriod {
  id: string;
  localDate: string;
  shiftName: string | null;
  grain: PeriodGrain;
  isExcluded: boolean;
  window: BoundedInterval;
}

interface PeriodRow {
  id: string;
  local_date: string;
  shift_name: string | null;
  grain: PeriodGrain;
  is_excluded: boolean;
  utc_start: Date;
  utc_end: Date;
}

/** The unit's current periods of an operational date, by start. Uses IDX_production_periods_tenant_date. */
export async function periodsOfDate(
  manager: EntityManager,
  key: { tenantId: string; unitId: string; localDate: string },
): Promise<DatePeriod[]> {
  const rows = await manager.query<PeriodRow[]>(
    `SELECT "id", to_char("local_date", 'YYYY-MM-DD') AS "local_date", "shift_name", "grain", "is_excluded",
            "utc_start", "utc_end"
       FROM "current_production_periods"
      WHERE "tenant_id" = $1 AND "unit_id" = $2 AND "local_date" = $3::date
      ORDER BY "utc_start"`,
    [key.tenantId, key.unitId, key.localDate],
  );
  return rows.map((row) => ({
    id: row.id,
    localDate: row.local_date,
    shiftName: row.shift_name,
    grain: row.grain,
    isExcluded: row.is_excluded,
    window: { start: new Date(row.utc_start), end: new Date(row.utc_end) },
  }));
}

/** The first of the date's periods (by start) the declared event is matched to (I10), else null. */
export function firstMatchedPeriod(
  event: DeclaredEventKey,
  periods: readonly DatePeriod[],
): DatePeriod | null {
  const windows = periods.map((p) => p.window);
  return (
    periods.find(
      (period) => declaredMatch(event, period, windows) === 'match',
    ) ?? null
  );
}

export interface MatchedPeriod {
  periodId: string;
  grain: PeriodGrain;
  window: BoundedInterval;
  isExcluded: boolean;
}

/** The current period a declared event is matched to (I10): of its unit and production date, the first match. */
export async function matchedPeriodOf(
  manager: EntityManager,
  event: DeclaredEventKey & { tenantId: string; unitId: string },
): Promise<MatchedPeriod | null> {
  if (!event.productionDate) return null;
  const periods = await periodsOfDate(manager, {
    tenantId: event.tenantId,
    unitId: event.unitId,
    localDate: event.productionDate,
  });
  const matched = firstMatchedPeriod(event, periods);
  return matched
    ? {
        periodId: matched.id,
        grain: matched.grain,
        window: matched.window,
        isExcluded: matched.isExcluded,
      }
    : null;
}
