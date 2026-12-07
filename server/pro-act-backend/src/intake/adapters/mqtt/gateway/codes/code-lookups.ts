import type { CodeField } from './alias-map';

/** What the look-ups need: a plain query (a `DataSource` or an `EntityManager`). */
export interface Queryable {
  query<T = unknown>(sql: string, parameters?: unknown[]): Promise<T>;
}

/** One row of a code table. */
export interface CodeRow {
  id: string;
  code: string;
}

/**
 * The unit of `code` (`units.code`, case-insensitive, the exact spelling first); null when unknown. `ORDER BY` puts
 * the exact spelling among the two rows `LIMIT 2` keeps, however many case variants the plant has.
 */
export async function unitByCode(
  db: Queryable,
  tenantId: string,
  code: string,
): Promise<CodeRow | null> {
  const rows = await db.query<CodeRow[]>(
    `SELECT "id", "code" FROM "units" WHERE "tenant_id" = $1 AND lower("code") = lower($2) ORDER BY ("code" = $2) DESC LIMIT 2`,
    [tenantId, code],
  );
  return pickCode(rows, code);
}

/** The asset of `code` under the unit (`assets.code`, case-insensitive, the exact spelling first); null when unknown. */
export async function assetByCode(
  db: Queryable,
  scope: { tenantId: string; unitId: string },
  code: string,
): Promise<CodeRow | null> {
  const rows = await db.query<CodeRow[]>(
    `SELECT "id", "code" FROM "assets" WHERE "tenant_id" = $1 AND "unit_id" = $2 AND lower("code") = lower($3) ORDER BY ("code" = $3) DESC LIMIT 2`,
    [scope.tenantId, scope.unitId, code],
  );
  return pickCode(rows, code);
}

/** The products a plant names by code: its own plus the organisation grades it enabled (`plant_products`, 5.3a). */
const PLANT_PRODUCT_SCOPE =
  `("tenant_id" = $1 OR ("tenant_id" IS NULL AND "id" IN ` +
  `(SELECT "product_id" FROM "plant_products" WHERE "tenant_id" = $1)))`;

/**
 * The product of `code` (`products.code`, case-insensitive, the exact spelling first) among the plant's own products
 * and the organisation grades it enabled (`plant_products`, 5.3a); null when unknown or not enabled.
 */
export async function productByCode(
  db: Queryable,
  tenantId: string,
  code: string,
): Promise<CodeRow | null> {
  const rows = await db.query<CodeRow[]>(
    `SELECT "id", "code" FROM "products" WHERE ${PLANT_PRODUCT_SCOPE} AND lower("code") = lower($2) ` +
      `ORDER BY ("code" = $2) DESC LIMIT 2`,
    [tenantId, code],
  );
  return pickCode(rows, code);
}

/**
 * Where an alias target of each checked field must exist (a shift is checked against the calendar in 4.7); a product
 * may be an enabled organisation grade (5.3a c5).
 */
const TARGET_SOURCES: Readonly<Record<Exclude<CodeField, 'shift'>, string>> = {
  unit: '"units" WHERE "tenant_id" = $1',
  equipment: '"assets" WHERE "tenant_id" = $1',
  reason: '"reason_codes" WHERE "tenant_id" = $1',
  product: `"products" WHERE ${PLANT_PRODUCT_SCOPE}`,
};

/** True when the plant has a code `code` (case-insensitive) of `field`; a shift name is always accepted. */
export async function targetCodeExists(
  db: Queryable,
  tenantId: string,
  target: { field: CodeField; code: string },
): Promise<boolean> {
  if (target.field === 'shift') return true;
  const rows = await db.query<unknown[]>(
    `SELECT 1 AS "found" FROM ${TARGET_SOURCES[target.field]} AND lower("code") = lower($2) LIMIT 1`,
    [tenantId, target.code],
  );
  return rows.length > 0;
}

/** One match, or the exact spelling among two that differ only in case; otherwise none. */
function pickCode(rows: readonly CodeRow[], code: string): CodeRow | null {
  const exact = rows.find((row) => row.code === code);
  if (exact) return exact;
  return rows.length === 1 ? rows[0] : null;
}
