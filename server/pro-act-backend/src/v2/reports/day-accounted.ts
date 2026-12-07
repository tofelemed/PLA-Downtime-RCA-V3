import { EntityManager } from 'typeorm';
import { planIdOf, planIdsOfVersions } from '../periods/period-plan-ids';
import { ReportScope } from './report-scope';

/** A day of the window accounted as one daily total (a `day` grain period): no shift or crew figures exist for it. */
export interface DayAccountedV2View {
  unitId: string;
  /** plant operational date, YYYY-MM-DD */
  localDate: string;
  periodId: string;
  /** plan of the period's selected plan version, null without one (as the statement rows resolve it) */
  planId: string | null;
}

/** Report groupings that split a day into shifts or crews: a day accounted per day has no row there (F4, T02). */
export const SHIFT_GROUPINGS: ReadonlySet<string> = new Set(['shift', 'crew']);

interface DayRow {
  periodId: string;
  unitId: string;
  localDate: string;
  selectedPlanVersionId: string | null;
}

/**
 * The current day-grain periods of a report scope (start in [from, to), tenant and units), by date then unit, each
 * with its plan (P4 4.10a, F4). Served by the production periods' (tenant, unit, start) index.
 */
export async function dayAccountedIn(
  manager: EntityManager,
  scope: Pick<ReportScope, 'tenantId' | 'unitIds' | 'from' | 'to'>,
): Promise<DayAccountedV2View[]> {
  const rows: DayRow[] = await manager.query(
    `SELECT p."id"::text AS "periodId", p."unit_id"::text AS "unitId",
            to_char(p."local_date", 'YYYY-MM-DD') AS "localDate",
            p."selected_plan_version_id"::text AS "selectedPlanVersionId"
       FROM "current_production_periods" p
      WHERE p."tenant_id" = $1 AND p."unit_id" = ANY($2::uuid[]) AND p."utc_start" >= $3 AND p."utc_start" < $4
        AND p."grain" = 'day'
      ORDER BY p."local_date", p."unit_id"`,
    [scope.tenantId, scope.unitIds, scope.from, scope.to],
  );
  if (rows.length === 0) return [];
  const plans = await planIdsOfVersions(manager, scope.tenantId, rows);
  return rows.map((row) => ({
    unitId: row.unitId,
    localDate: row.localDate,
    periodId: row.periodId,
    planId: planIdOf(row, plans),
  }));
}

/** The day list a report answers: the scope's day periods when it groups by shift or crew, else none. */
export function dayAccountedFor(
  manager: EntityManager,
  scope: ReportScope,
  groupings: readonly string[],
): Promise<DayAccountedV2View[]> {
  return groupings.some((g) => SHIFT_GROUPINGS.has(g))
    ? dayAccountedIn(manager, scope)
    : Promise.resolve([]);
}
