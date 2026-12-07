import { EntityManager } from 'typeorm';
import type { CadenceRow } from '../domain/cadence/unit-cadence';
import type { PeriodGrain } from '../domain/cadence/period-grain';

interface CadenceSqlRow {
  id: string;
  unit_id: string;
  from_date: string;
  grain: PeriodGrain;
}

/** The approved cadence rows of the units, by unit and first date (P4 4.2a). */
export async function loadCadenceRows(
  manager: EntityManager,
  scope: { tenantId: string; unitIds: readonly string[] },
): Promise<CadenceRow[]> {
  if (scope.unitIds.length === 0) return [];
  const rows = await manager.query<CadenceSqlRow[]>(
    `SELECT "id", "unit_id", to_char("from_date", 'YYYY-MM-DD') AS "from_date", "grain"
       FROM "unit_period_grains"
      WHERE "tenant_id" = $1 AND "unit_id" = ANY($2::uuid[]) AND "state" = 'approved'
      ORDER BY "unit_id", "from_date"`,
    [scope.tenantId, [...scope.unitIds]],
  );
  return rows.map(toCadenceRow);
}

/** The approved cadence rows of every unit of the plant (few rows per unit: one per grain change). */
export async function loadPlantCadenceRows(
  manager: EntityManager,
  tenantId: string,
): Promise<CadenceRow[]> {
  const rows = await manager.query<CadenceSqlRow[]>(
    `SELECT "id", "unit_id", to_char("from_date", 'YYYY-MM-DD') AS "from_date", "grain"
       FROM "unit_period_grains"
      WHERE "tenant_id" = $1 AND "state" = 'approved'
      ORDER BY "unit_id", "from_date"`,
    [tenantId],
  );
  return rows.map(toCadenceRow);
}

function toCadenceRow(row: CadenceSqlRow): CadenceRow {
  return {
    id: row.id,
    unitId: row.unit_id,
    fromDate: row.from_date,
    grain: row.grain,
  };
}
