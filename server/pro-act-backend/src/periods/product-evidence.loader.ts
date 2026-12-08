import { EntityManager } from 'typeorm';
import type { PeriodGrain } from '../domain/cadence/period-grain';
import { declaredMatch } from '../domain/accounting/declared-match';
import { plantProductIds } from '../product/plant-products';
import { carryInFloor, ProductEvidence } from './product-evidence';

interface TransitionRow {
  id: string;
  unit_id: string;
  start_time: Date;
  to_product_id: string;
}

interface PayloadRow {
  id: string;
  unit_id: string;
  production_date: string;
  shift_name: string | null;
  start_time: Date;
  end_time: Date | null;
  product_code: string | null;
}

/** A period whose declared payload product is read (declared mode). */
export interface DeclaredPeriodRef {
  id: string;
  unitId: string;
  localDate: string;
  shiftName: string | null;
  grain: PeriodGrain;
  utcStart: Date;
  utcEnd: Date;
}

const LIVE = `e."physical_state" IN ('open', 'closed')`;

/**
 * Grade transitions of the units starting in `[from, to)` plus each unit's latest one in `[floor, from)` (it carries
 * in; `floor` = from − CARRY_IN_HORIZON_DAYS, P5 review M8).
 * Uses IDX_production_events_tenant_unit_start.
 */
const TRANSITIONS_SQL = `(SELECT e."id", e."unit_id", e."start_time", e."to_product_id" FROM "production_events" e
   WHERE e."tenant_id" = $1 AND e."unit_id" = ANY($2::uuid[]) AND e."physical_type" = 'grade_transition'
     AND e."to_product_id" IS NOT NULL AND ${LIVE} AND e."start_time" >= $3 AND e."start_time" < $4)
 UNION ALL
 (SELECT DISTINCT ON (e."unit_id") e."id", e."unit_id", e."start_time", e."to_product_id" FROM "production_events" e
   WHERE e."tenant_id" = $1 AND e."unit_id" = ANY($2::uuid[]) AND e."physical_type" = 'grade_transition'
     AND e."to_product_id" IS NOT NULL AND ${LIVE} AND e."start_time" < $3
     AND e."start_time" >= $5
   ORDER BY e."unit_id", e."start_time" DESC, e."id" DESC)`;

/** The declared losses of the unit dates with the product code of their latest source revision (the P3 fact). */
const PAYLOADS_SQL = `SELECT e."id", e."unit_id", to_char(e."production_date", 'YYYY-MM-DD') AS "production_date",
       e."shift_name", e."start_time", e."end_time", r."source_facts" ->> 'productCode' AS "product_code"
  FROM "production_events" e
  JOIN LATERAL (SELECT er."source_facts" FROM "event_revisions" er WHERE er."event_id" = e."id" AND er."kind" = 'source'
                 ORDER BY er."revision" DESC LIMIT 1) r ON true
 WHERE e."tenant_id" = $1 AND e."physical_type" = 'production_loss' AND ${LIVE}
   AND (e."unit_id", e."production_date") IN (SELECT * FROM unnest($2::uuid[], $3::date[]))`;

/**
 * 5.3b (P03): grade-transition evidence of the running product per unit, for every period of `[from, to)` at once
 * (one query, no per-period load).
 */
export async function loadTransitionEvidence(
  manager: EntityManager,
  scope: { tenantId: string; unitIds: readonly string[]; from: Date; to: Date },
): Promise<Map<string, ProductEvidence[]>> {
  const byUnit = new Map<string, ProductEvidence[]>();
  if (scope.unitIds.length === 0) return byUnit;
  const rows = await manager.query<TransitionRow[]>(TRANSITIONS_SQL, [
    scope.tenantId,
    [...scope.unitIds],
    scope.from,
    scope.to,
    carryInFloor(scope.from),
  ]);
  for (const row of rows) {
    const list = byUnit.get(row.unit_id) ?? [];
    list.push({
      at: new Date(row.start_time),
      productId: row.to_product_id,
      source: 'grade_transition',
      eventId: row.id,
    });
    byUnit.set(row.unit_id, list);
  }
  return byUnit;
}

/** Delivered product code → the plant product with that code (own or enabled organisation grade); unknown → none. */
async function productsByCode(
  manager: EntityManager,
  tenantId: string,
  codes: readonly string[],
): Promise<Map<string, string>> {
  if (codes.length === 0) return new Map();
  const ids = [...(await plantProductIds(manager, tenantId))];
  const rows = await manager.query<ProductCodeRow[]>(
    `SELECT "id", upper("code") AS "code", ("tenant_id" IS NOT NULL) AS "own" FROM "products"
      WHERE "id" = ANY($1::uuid[]) AND upper("code") = ANY($2::text[])`,
    [ids, codes.map((c) => c.toUpperCase())],
  );
  return productIdByCode(rows);
}

interface ProductCodeRow {
  id: string;
  code: string;
  own: boolean;
}

/**
 * Code → product id. When a plant product and an enabled organisation grade share a code, the plant's own product
 * wins; between two of the same kind, the lower id (deterministic, never row order) (P5 review M8).
 */
export function productIdByCode(
  rows: readonly ProductCodeRow[],
): Map<string, string> {
  const ranked = [...rows].sort(
    (a, b) => Number(a.own) - Number(b.own) || b.id.localeCompare(a.id),
  );
  return new Map(ranked.map((row) => [row.code, row.id]));
}

/**
 * 5.3b (P03): per declared period, the product of the PLA message matched to it (I10) as `declared_payload` evidence;
 * an unknown product code gives none.
 */
export async function loadDeclaredEvidence(
  manager: EntityManager,
  tenantId: string,
  periods: readonly DeclaredPeriodRef[],
): Promise<Map<string, ProductEvidence[]>> {
  const byPeriod = new Map<string, ProductEvidence[]>();
  if (periods.length === 0) return byPeriod;
  const rows = await manager.query<PayloadRow[]>(PAYLOADS_SQL, [
    tenantId,
    periods.map((p) => p.unitId),
    periods.map((p) => p.localDate),
  ]);
  const codes = [...new Set(rows.flatMap((r) => r.product_code ?? []))];
  const products = await productsByCode(manager, tenantId, codes);
  for (const period of periods) {
    const evidence = rows.flatMap((row) =>
      payloadOf(row, period, periods, products),
    );
    if (evidence.length > 0) byPeriod.set(period.id, evidence);
  }
  return byPeriod;
}

/** The row's product as evidence for the period when the row is the period's declared event. */
function payloadOf(
  row: PayloadRow,
  period: DeclaredPeriodRef,
  periods: readonly DeclaredPeriodRef[],
  products: ReadonlyMap<string, string>,
): ProductEvidence[] {
  if (row.unit_id !== period.unitId || !row.product_code) return [];
  const productId = products.get(row.product_code.toUpperCase());
  if (!productId) return [];
  const windows = periods
    .filter(
      (p) => p.unitId === period.unitId && p.localDate === period.localDate,
    )
    .map((p) => ({ start: p.utcStart, end: p.utcEnd }));
  const key = {
    productionDate: row.production_date,
    shiftName: row.shift_name,
    start: new Date(row.start_time),
    end: row.end_time ? new Date(row.end_time) : null,
  };
  const target = {
    localDate: period.localDate,
    shiftName: period.shiftName,
    grain: period.grain,
    window: { start: period.utcStart, end: period.utcEnd },
  };
  if (declaredMatch(key, target, windows) !== 'match') return [];
  return [
    {
      at: period.utcStart,
      productId,
      source: 'declared_payload',
      eventId: row.id,
    },
  ];
}
