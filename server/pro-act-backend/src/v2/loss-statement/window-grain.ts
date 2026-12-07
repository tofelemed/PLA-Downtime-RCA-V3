import { EntityManager } from 'typeorm';
import type { PeriodGrain } from '../../domain/cadence/period-grain';
import { ReportScope } from '../reports/report-scope';

/** The grain of a report window: one grain, or `mixed` across a cadence switch (P4 4.8, T08). */
export type WindowGrain = PeriodGrain | 'mixed';

/**
 * The distinct `grain` of the window's current periods (start in `[from, to)`, the report's units): `shift`, `day`,
 * `mixed` when both, null without any period. Uses IDX_production_periods_tenant_start.
 */
export async function windowGrain(
  manager: EntityManager,
  scope: ReportScope,
): Promise<WindowGrain | null> {
  if (scope.unitIds.length === 0) return null;
  const rows = await manager.query<Array<{ grain: PeriodGrain }>>(
    `SELECT DISTINCT p."grain" FROM "current_production_periods" p
      WHERE p."tenant_id" = $1 AND p."unit_id" = ANY($2::uuid[]) AND p."utc_start" >= $3 AND p."utc_start" < $4`,
    [scope.tenantId, scope.unitIds, scope.from, scope.to],
  );
  if (rows.length === 0) return null;
  return rows.length > 1 ? 'mixed' : rows[0].grain;
}
