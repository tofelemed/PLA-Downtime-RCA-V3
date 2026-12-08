import { EntityManager } from 'typeorm';
import { plantTotalFlagSql } from '../../plant-model/plant-total-flag-sql';
import type { ReportScope } from './report-scope';

/** `flagged` = the units that count in the plant total; `all_selected` = one unit or none flagged: every unit. */
export type PlantTotalBasis = 'flagged' | 'all_selected';

/** F01 (5.7a): which units a report's totals sum and which it leaves out (their losses are counted downstream). */
export interface PlantTotalV2View {
  countedUnitIds: string[];
  leftOutUnitIds: string[];
  basis: PlantTotalBasis;
  /** S-c: counted units that feed another counted unit (approved feed route in force): a loss may count twice */
  countedFeedsCounted: string[];
}

/** The scope's plant-total fields (`ReportScope.totalUnitIds` / `totalBasis` / `countedFeedsCounted`). */
export interface PlantTotalScope {
  totalUnitIds: string[];
  totalBasis: PlantTotalBasis;
  countedFeedsCounted: string[];
}

/**
 * Decision 19 / D-P5-7: totals sum the flagged units; a scope of one unit, or of units none of which is flagged,
 * sums every selected unit (a report of off units never shows an empty total).
 */
export function totalUnitsOf(
  units: ReadonlyArray<{ id: string; countsInPlantTotal: boolean }>,
): { unitIds: string[]; basis: PlantTotalBasis } {
  const flagged = units.filter((unit) => unit.countsInPlantTotal);
  if (units.length <= 1 || flagged.length === 0) {
    return { unitIds: units.map((unit) => unit.id), basis: 'all_selected' };
  }
  return { unitIds: flagged.map((unit) => unit.id), basis: 'flagged' };
}

export function plantTotalOf(scope: ReportScope): PlantTotalV2View {
  const counted = new Set(scope.totalUnitIds);
  return {
    countedUnitIds: [...scope.totalUnitIds],
    leftOutUnitIds: scope.unitIds.filter((id) => !counted.has(id)),
    basis: scope.totalBasis,
    countedFeedsCounted: [...scope.countedFeedsCounted],
  };
}

/** The scope a total or fold reads: only the counted units; per-unit groups keep `scope.unitIds`. */
export function totalScopeOf(scope: ReportScope): ReportScope {
  return { ...scope, unitIds: [...scope.totalUnitIds] };
}

const FEEDS_SQL = `SELECT DISTINCT r."from_unit_id" AS "unit_id" FROM "plant_flow_routes" r
  WHERE r."tenant_id" = $1 AND r."route_role" = 'feed' AND r."state" = 'approved'
    AND r."effective_from" <= now() AND (r."effective_to" IS NULL OR r."effective_to" > now())
    AND r."from_unit_id" = ANY($2::uuid[]) AND r."to_unit_id" = ANY($2::uuid[])
  ORDER BY 1`;

const FLAG_SQL = plantTotalFlagSql({
  tenant: '$1',
  unitId: 'u."id"',
  at: '$3',
  cached: 'u."counts_in_plant_total"',
});

/**
 * The plant-total fields of a scope's units: their flags in force at the window's last instant (P5 review I7: a
 * window before a change keeps the totals it had), then the feed routes between the counted ones.
 */
export async function plantTotalScope(
  manager: EntityManager,
  tenantId: string,
  unitIds: readonly string[],
  to: Date,
): Promise<PlantTotalScope> {
  const rows: Array<{ id: string; counts: boolean }> = await manager.query(
    `SELECT u."id", ${FLAG_SQL} AS "counts" FROM "units" u
      WHERE u."tenant_id" = $1 AND u."id" = ANY($2::uuid[]) ORDER BY u."id"`,
    [tenantId, [...unitIds], new Date(to.getTime() - 1)],
  );
  const total = totalUnitsOf(
    rows.map((row) => ({ id: row.id, countsInPlantTotal: row.counts })),
  );
  const feeds: Array<{ unit_id: string }> =
    total.unitIds.length > 1
      ? await manager.query(FEEDS_SQL, [tenantId, total.unitIds])
      : [];
  return {
    totalUnitIds: total.unitIds,
    totalBasis: total.basis,
    countedFeedsCounted: feeds.map((row) => row.unit_id),
  };
}

/** A report body with the units its totals sum (F01, 5.7a). */
export type WithPlantTotal<T> = T & { plantTotal: PlantTotalV2View };

export function withPlantTotal<T extends object>(
  data: T,
  scope: ReportScope,
): WithPlantTotal<T> {
  return { ...data, plantTotal: plantTotalOf(scope) };
}
