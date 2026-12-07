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
  rowVersion: number;
  createdAt: string;
  updatedAt: string;
}

export function toProductView(product: Product): ProductV2View {
  return {
    id: product.id,
    code: product.code,
    name: product.name,
    isActive: product.isActive,
    description: product.description ?? null,
    availability: product.tenantId ? 'plant' : 'organization',
    rowVersion: product.rowVersion,
    createdAt: product.createdAt.toISOString(),
    updatedAt: product.updatedAt.toISOString(),
  };
}
