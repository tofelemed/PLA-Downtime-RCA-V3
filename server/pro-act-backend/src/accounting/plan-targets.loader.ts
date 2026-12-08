import { EntityManager } from 'typeorm';
import { Dec, formatDec, ZERO } from '../domain/actuals/decimal';
import { PeriodProductSlice } from '../periods/entities/period-product-slice.entity';
import { clipLeafTarget } from './plan-target-clip';

/** A plan period's target with the window it was planned for. */
export interface PlanPeriodTarget {
  id: string;
  target: string;
  start: Date;
  end: Date;
}

interface PlanPeriodRow {
  id: string;
  tenant_id: string;
  plan_version_id: string;
  unit_id: string;
  target: string;
  utc_start: Date;
  utc_end: Date;
  /** the leaf's product (5.3b: a slice of another running product filters by the displaced leaf's product) */
  product_id?: string;
}

const OWN_SQL = `SELECT pp."id", pp."tenant_id", pp."plan_version_id", pp."unit_id", pp."target"::text AS "target",
       pp."utc_start", pp."utc_end", ps."product_id"
  FROM "plan_periods" pp JOIN "plan_product_slices" ps ON ps."id" = pp."slice_id" WHERE pp."id" = ANY($1::uuid[])`;

/**
 * Plan periods of one plan version, unit and product overlapping a window (P4 4.9, P06: only the leaves of the slice's
 * product; IDX_plan_periods_tenant_unit_start, the slice by primary key).
 */
const OVERLAPPING_SQL = `SELECT pp."id", pp."tenant_id", pp."plan_version_id", pp."unit_id", pp."target"::text AS "target",
       pp."utc_start", pp."utc_end"
  FROM "plan_periods" pp JOIN "plan_product_slices" ps ON ps."id" = pp."slice_id" AND ps."product_id" = $6
 WHERE pp."tenant_id" = $1 AND pp."unit_id" = $2 AND pp."plan_version_id" = $3 AND pp."utc_start" < $5
   AND pp."utc_end" > $4
 ORDER BY pp."utc_start", pp."id"`;

const toTarget = (row: PlanPeriodRow): PlanPeriodTarget => ({
  id: row.id,
  target: row.target,
  start: new Date(row.utc_start),
  end: new Date(row.utc_end),
});

/** A slice wider than its plan period: the declared slice over the whole period (spec D4). */
const widened = (slice: PeriodProductSlice, own: PlanPeriodRow) =>
  slice.windowFrom < new Date(own.utc_start) ||
  slice.windowTo > new Date(own.utc_end);

/**
 * Slice id → the plan periods whose targets the slice carries: its own plan period, or — for a declared
 * slice widened past it to the whole period — every plan period of the same plan version, unit and product the
 * slice overlaps (a declared day over three shift plan periods carries their three targets, pro rata; P06: a leaf of
 * another product is not the slice's). 5.3b (B29): a slice of another running product on a displaced leaf
 * (`running_product_differs_from_plan`) filters by the displaced leaf's product; every leaf is clipped to the slice
 * window (`clipLeafTarget`).
 */
export async function loadSliceTargets(
  manager: EntityManager,
  slices: readonly PeriodProductSlice[],
): Promise<Map<string, PlanPeriodTarget[]>> {
  const ids = slices.flatMap((s) => (s.planPeriodId ? [s.planPeriodId] : []));
  if (ids.length === 0) return new Map();
  const rows: PlanPeriodRow[] = await manager.query(OWN_SQL, [ids]);
  const byId = new Map(rows.map((r) => [r.id, r]));
  const targets = new Map<string, PlanPeriodTarget[]>();
  for (const slice of slices) {
    const own = byId.get(slice.planPeriodId ?? '');
    if (!own) continue;
    if (!widened(slice, own)) {
      targets.set(slice.id, [toTarget(own)]);
      continue;
    }
    const overlapping: PlanPeriodRow[] = await manager.query(OVERLAPPING_SQL, [
      own.tenant_id,
      own.unit_id,
      own.plan_version_id,
      slice.windowFrom,
      slice.windowTo,
      own.product_id ?? slice.productId,
    ]);
    targets.set(slice.id, overlapping.map(toTarget));
  }
  return targets;
}

/** The slice's target from the plan periods it carries, each leaf clipped to the slice window (LA-07, B29). */
export function targetOfSlice(
  slice: PeriodProductSlice,
  targets: ReadonlyMap<string, readonly PlanPeriodTarget[]>,
): string | null {
  const planned = targets.get(slice.id);
  if (!planned || planned.length === 0) return null;
  const window = { start: slice.windowFrom, end: slice.windowTo };
  const total = planned.reduce(
    (sum, leaf) => sum.plus(clipLeafTarget(new Dec(leaf.target), leaf, window)),
    ZERO,
  );
  return formatDec(total);
}
