import { EntityManager } from 'typeorm';

/**
 * SQL of a unit's "counts in plant total" in force at an instant (P5 review I7): its approved version whose
 * half-open validity contains `at`, else the unit's cached flag (a unit created outside the API before its first
 * version). `tenant`, `unitId`, `at` and `cached` are SQL expressions. Uses IDX_unit_plant_total_versions_tenant_unit.
 */
export function plantTotalFlagSql(sql: {
  tenant: string;
  unitId: string;
  at: string;
  cached: string;
}): string {
  return `COALESCE((SELECT v."counts_in_plant_total" FROM "unit_plant_total_versions" v
     WHERE v."tenant_id" = ${sql.tenant} AND v."unit_id" = ${sql.unitId} AND v."state" = 'approved'
       AND v."effective_from" <= ${sql.at} AND (v."effective_to" IS NULL OR v."effective_to" > ${sql.at})
     ORDER BY v."effective_from" DESC LIMIT 1), ${sql.cached})`;
}

/**
 * The end of the plant's last month whose close is not open (the latest period end of its days), or null: a change of
 * the flag may not start before it, so a closed month keeps its totals (409 MONTH_CLOSED).
 */
export async function closedMonthsEnd(
  manager: EntityManager,
  tenantId: string,
): Promise<Date | null> {
  const rows: Array<{ boundary: Date | null }> = await manager.query(
    `SELECT max(p."utc_end") AS "boundary" FROM "current_production_periods" p
      WHERE p."tenant_id" = $1 AND p."local_date" < (
        SELECT max(mc."end_date") FROM "month_closes" mc WHERE mc."tenant_id" = $1 AND mc."state" <> 'open')`,
    [tenantId],
  );
  return rows[0]?.boundary ? new Date(rows[0].boundary) : null;
}
