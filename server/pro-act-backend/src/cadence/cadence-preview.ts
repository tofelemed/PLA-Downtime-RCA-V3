import { EntityManager } from 'typeorm';
import type { DayRange } from '../periods/day-blockers';
import type { CadencePreview } from './entities/unit-period-grain.entity';

/**
 * What approving a cadence request would rebuild (A22, R8): the unit's current periods in the range and their
 * draft or in-review revisions, shown before approval.
 */
export async function cadencePreview(
  manager: EntityManager,
  scope: DayRange,
): Promise<CadencePreview> {
  const [row] = await manager.query<
    Array<{ periods: number; revisions: number }>
  >(
    `SELECT count(*)::int AS "periods",
            coalesce(sum((SELECT count(*) FROM "accounting_revisions" r
                           WHERE r."period_id" = p."id" AND r."lifecycle" IN ('draft', 'in_review'))), 0)::int AS "revisions"
       FROM "current_production_periods" p
      WHERE p."tenant_id" = $1 AND p."unit_id" = $2 AND p."local_date" >= $3::date
        AND ($4::date IS NULL OR p."local_date" < $4::date)`,
    [scope.tenantId, scope.unitId, scope.fromDate, scope.toDate],
  );
  return {
    fromDate: scope.fromDate,
    toDate: scope.toDate,
    currentPeriods: row?.periods ?? 0,
    openRevisions: row?.revisions ?? 0,
  };
}
