import { UnprocessableEntityException } from '@nestjs/common';
import { EntityManager } from 'typeorm';

/** The products a plant may use: its own plus the organisation products it enabled (`plant_products`). */
const PLANT_PRODUCT_IDS_SQL =
  `SELECT "id" FROM "products" WHERE "tenant_id" = $1 ` +
  `UNION SELECT "product_id" AS "id" FROM "plant_products" WHERE "tenant_id" = $1`;

/** The product as the plant sees it: own (`tenant_id` set) or of its organisation, and whether it is enabled. */
const VISIBLE_PRODUCT_SQL =
  `SELECT p."tenant_id", (pp."id" IS NOT NULL) AS "enabled" FROM "products" p ` +
  `LEFT JOIN "plant_products" pp ON pp."product_id" = p."id" AND pp."tenant_id" = $2 ` +
  `WHERE p."id" = $1 AND (p."tenant_id" = $2 OR (p."tenant_id" IS NULL AND p."organization_id" = ` +
  `(SELECT t."organization_id"::text FROM "tenants" t WHERE t."id" = $2)))`;

/**
 * 5.3a (F1): ids of the plant's own products plus the organisation grades the plant enabled. Profiles, plans,
 * transition standards and the gateway accept only these.
 */
export async function plantProductIds(
  manager: EntityManager,
  tenantId: string,
): Promise<Set<string>> {
  const rows = await manager.query<Array<{ id: string }>>(
    PLANT_PRODUCT_IDS_SQL,
    [tenantId],
  );
  return new Set(rows.map((row) => row.id));
}

/** A product the plant sees is usable when it is the plant's own (`tenantId` set) or an enabled organisation grade. */
export function isPlantProduct(
  product: { tenantId: string | null },
  enabled: ReadonlySet<string>,
  id: string,
): boolean {
  return product.tenantId !== null || enabled.has(id);
}

/**
 * The product must be usable at the plant: an unknown or foreign id is 422 `INVALID_REFERENCE` on `field` (no
 * existence leak); an organisation grade the plant has not enabled is 422 `PRODUCT_NOT_ENABLED`.
 */
export async function assertPlantProduct(
  manager: EntityManager,
  tenantId: string,
  productId: string,
  field = 'productId',
): Promise<void> {
  const [row] = await manager.query<
    Array<{ tenant_id: string | null; enabled: boolean }>
  >(VISIBLE_PRODUCT_SQL, [productId, tenantId]);
  if (!row) {
    throw new UnprocessableEntityException({
      code: 'INVALID_REFERENCE',
      message: `${field} is not a product of the tenant`,
    });
  }
  if (row.tenant_id !== null || row.enabled) return;
  throw new UnprocessableEntityException({
    code: 'PRODUCT_NOT_ENABLED',
    message:
      'this organisation grade is not enabled at this plant; enable it on the product page first',
    details: { productId },
  });
}
