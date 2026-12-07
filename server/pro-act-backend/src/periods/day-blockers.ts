import { UnprocessableEntityException } from '@nestjs/common';
import { EntityManager } from 'typeorm';

/** Why a production date may not be rebuilt (P4 4.2a / 4.5, A21, decision 3). */
export interface DayBlocker {
  date: string;
  kind: 'approved_revision' | 'actuals_adjustment' | 'data_hold';
}

export interface DayRange {
  tenantId: string;
  unitId: string;
  fromDate: string;
  /** exclusive; null = open-ended */
  toDate: string | null;
}

/**
 * Dates of the range whose current periods have an approved revision, an approved or proposed actuals adjustment, or
 * an open data hold: retiring them would drop an approved correction's effect or orphan an inbox item, so they count
 * as approved days. One row per date and kind, by date.
 */
export async function dayBlockers(
  manager: EntityManager,
  scope: DayRange,
): Promise<DayBlocker[]> {
  return manager.query<DayBlocker[]>(
    `SELECT DISTINCT to_char(p."local_date", 'YYYY-MM-DD') AS "date", b."kind"
       FROM "current_production_periods" p
       CROSS JOIN LATERAL (
         SELECT 'approved_revision' AS "kind" WHERE EXISTS (
           SELECT 1 FROM "accounting_revisions" r WHERE r."period_id" = p."id" AND r."lifecycle" = 'approved')
         UNION ALL
         SELECT 'actuals_adjustment' WHERE EXISTS (
           SELECT 1 FROM "actuals_adjustments" a WHERE a."period_id" = p."id" AND a."state" IN ('approved', 'proposed'))
         UNION ALL
         SELECT 'data_hold' WHERE EXISTS (
           SELECT 1 FROM "period_data_holds" h WHERE h."period_id" = p."id" AND h."ended_at" IS NULL)
       ) b
      WHERE p."tenant_id" = $1 AND p."unit_id" = $2 AND p."local_date" >= $3::date
        AND ($4::date IS NULL OR p."local_date" < $4::date)
      ORDER BY 1, 2`,
    [scope.tenantId, scope.unitId, scope.fromDate, scope.toDate],
  );
}

/** 422 `CADENCE_DAY_APPROVED` naming the blocked dates and the blockers (A21: one code for every kind). */
export function approvedDayRefusal(
  blockers: readonly DayBlocker[],
): UnprocessableEntityException {
  const dates = [...new Set(blockers.map((blocker) => blocker.date))];
  return new UnprocessableEntityException({
    code: 'CADENCE_DAY_APPROVED',
    message: `approved days cannot change their cadence: ${dates.join(', ')}`,
    details: { dates, blockers },
  });
}
