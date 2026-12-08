import { EntityManager } from 'typeorm';

/** The label of OEE shown for a unit that declares its losses (owner decision 2026-12-08). */
export const READINGS_LABEL = 'from meter readings';

/**
 * The units of the shown runs that accounted on the declared basis (`calculation_runs.loss_basis`): their losses are
 * the OT system's declared figures, so their OEE stands on the meter readings alone (owner decision 2026-12-08).
 * One query over the report's run ids (primary key).
 */
const DECLARED_UNITS_SQL = `SELECT DISTINCT p."unit_id"::text AS "unitId"
  FROM "calculation_runs" r
  JOIN "current_production_periods" p ON p."tenant_id" = r."tenant_id" AND p."id" = r."period_id"
 WHERE r."tenant_id" = $1 AND r."id" = ANY($2::uuid[]) AND r."loss_basis" = 'declared'
 ORDER BY 1`;

export interface OeeReadingsBasis {
  declaredUnitIds: string[];
  readingsLabel: string | null;
}

export async function oeeReadingsBasis(
  manager: EntityManager,
  tenantId: string,
  runIds: readonly string[],
): Promise<OeeReadingsBasis> {
  if (runIds.length === 0) return { declaredUnitIds: [], readingsLabel: null };
  const rows = await manager.query<Array<{ unitId: string }>>(
    DECLARED_UNITS_SQL,
    [tenantId, runIds],
  );
  const declaredUnitIds = rows.map((row) => row.unitId);
  return {
    declaredUnitIds,
    readingsLabel: declaredUnitIds.length > 0 ? READINGS_LABEL : null,
  };
}
