import { EntityManager } from 'typeorm';
import { Dec, formatDec, ZERO } from '../../domain/actuals/decimal';
import { KpiMetric } from '../../domain/kpi/kpi.types';
import { params, SHOWN } from './report-sql';
import { ReportScope } from './report-scope';

/** D-P7-9 (7.7d): a downtime group of derived starvation — the upstream unit it is charged to. */
export interface StarvationOriginView {
  kind: 'upstream_starvation';
  unitId: string;
  unitCode: string;
  /** the upstream unit's stop is still open at a shown run's instant */
  ongoing: boolean;
}

/** OD9: derived starvation whose origin unit is in the scope too — counted at that unit, listed apart. */
export interface StarvationAtOriginView {
  originUnitId: string;
  originUnitCode: string;
  seconds: string;
}

/** Unit codes of the tenant's units (id → code). */
export async function unitCodesOf(
  manager: EntityManager,
  tenantId: string,
  unitIds: readonly string[],
): Promise<Map<string, string>> {
  if (unitIds.length === 0) return new Map();
  const rows: Array<{ id: string; code: string }> = await manager.query(
    `SELECT "id"::text AS "id", "code" FROM "units" WHERE "tenant_id" = $1 AND "id"::text = ANY($2::text[])`,
    [tenantId, [...new Set(unitIds)]],
  );
  return new Map(rows.map((r) => [r.id, r.code]));
}

/** Origin of a breakdown group: null for an ordinary group, else the unit and its code. */
export function originView(
  originUnitId: string | null,
  ongoing: boolean,
  codes: ReadonlyMap<string, string>,
): StarvationOriginView | null {
  if (!originUnitId) return null;
  return {
    kind: 'upstream_starvation',
    unitId: originUnitId,
    unitCode: codes.get(originUnitId) ?? originUnitId,
    ongoing,
  };
}

/** $1–$5 the shown runs: derived starvation seconds (reason rows, every stop kind) per origin unit in the scope. */
const AT_ORIGIN_SQL = `${SHOWN}
 SELECT k."scope"->'origin'->>'unitId' AS "origin_unit_id", sum(k."numerator")::text AS "seconds"
   FROM shown s
   JOIN "kpi_results" k ON k."run_id" = s."run_id" AND k."tenant_id" = $1 AND k."metric" = 'downtime_total'
    AND k."scope"->>'level' = 'breakdown' AND k."scope"->>'dimension' = 'reason'
    AND k."scope" ? 'origin' AND (k."scope"->'origin'->>'unitId')::uuid = ANY($2::uuid[])
  GROUP BY 1 ORDER BY 1`;

/**
 * OD9: in a multi-unit scope, the derived starvation of its units whose origin unit is in the scope as well (that
 * unit counts the same seconds as its own stop). Empty with one unit: its derived starvation is its own downtime.
 */
export async function starvationAtOrigin(
  manager: EntityManager,
  scope: ReportScope,
): Promise<StarvationAtOriginView[]> {
  if (scope.unitIds.length < 2) return [];
  const rows: Array<{ origin_unit_id: string; seconds: string }> =
    await manager.query(AT_ORIGIN_SQL, params(scope));
  const codes = await unitCodesOf(
    manager,
    scope.tenantId,
    rows.map((r) => r.origin_unit_id),
  );
  return rows.map((r) => ({
    originUnitId: r.origin_unit_id,
    originUnitCode: codes.get(r.origin_unit_id) ?? r.origin_unit_id,
    seconds: formatDec(new Dec(r.seconds)),
  }));
}

/** The summary durations derived starvation sits in (stopped time, class external). */
const COUNTED_AT_ORIGIN: ReadonlySet<KpiMetric> = new Set<KpiMetric>([
  'downtime_total',
  'downtime_external',
]);

/** OD9: the multi-unit summary without the derived seconds counted at their origin unit (`starvationAtOrigin`). */
export function withoutCountedAtOrigin<
  T extends {
    metric: KpiMetric;
    numerator: string | null;
    value: string | null;
  },
>(summary: readonly T[], atOrigin: readonly StarvationAtOriginView[]): T[] {
  if (atOrigin.length === 0) return [...summary];
  const seconds = atOrigin.reduce((s, a) => s.plus(a.seconds), ZERO);
  const less = (value: string | null) =>
    value === null ? null : formatDec(new Dec(value).minus(seconds));
  return summary.map((view) =>
    COUNTED_AT_ORIGIN.has(view.metric)
      ? { ...view, numerator: less(view.numerator), value: less(view.value) }
      : view,
  );
}
