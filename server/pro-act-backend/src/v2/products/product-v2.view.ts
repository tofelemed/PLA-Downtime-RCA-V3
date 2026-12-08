import { isPlantProduct } from '../../product/plant-products';
import { Product } from '../../product/product.entity';

/** Who can use a product: every plant of the organisation, or one plant only. */
export type ProductAvailability = 'organization' | 'plant';

/**
 * `GET /api/v2/products` item and `GET /api/v2/products/{id}`: what a product picker needs (plan 3.4) plus
 * the master data the v2 master-data screens edit. A product carries no unit of measure or cost: the
 * quantity unit belongs to each production profile and rates to the valuation rates (6.4c, K7).
 */
export interface ProductV2View {
  id: string;
  code: string;
  name: string;
  isActive: boolean;
  description: string | null;
  /** organisation = shared by every plant of the organisation (no plant); plant = the acting plant only */
  availability: ProductAvailability;
  /** grade family of the organisation catalogue (5.3a) */
  family: string | null;
  /** grade specification text (5.3a) */
  spec: string | null;
  /** the acting plant may use it in profiles, plans and transition standards: its own product or an enabled grade */
  enabledAtPlant: boolean;
  rowVersion: number;
  createdAt: string;
  updatedAt: string;
}

/** `enabled`: the acting plant's usable product ids (`plantProductIds`). */
export function toProductView(
  product: Product,
  enabled: ReadonlySet<string>,
): ProductV2View {
  return {
    id: product.id,
    code: product.code,
    name: product.name,
    isActive: product.isActive,
    description: product.description ?? null,
    availability: product.tenantId ? 'plant' : 'organization',
    family: product.family ?? null,
    spec: product.spec ?? null,
    enabledAtPlant: isPlantProduct(
      { tenantId: product.tenantId ?? null },
      enabled,
      product.id,
    ),
    rowVersion: product.rowVersion,
    createdAt: product.createdAt.toISOString(),
    updatedAt: product.updatedAt.toISOString(),
  };
}
