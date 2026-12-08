import {
  ConflictException,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectEntityManager } from '@nestjs/typeorm';
import { EntityManager } from 'typeorm';
import { RequestContext } from '../../common/context/request-context';
import { Product } from '../../product/product.entity';
import { writerStamp } from '../master-data/common/master-data-writer';
import { ProductV2View } from './product-v2.view';
import { ProductsV2Service } from './products-v2.service';

/** What still uses an enabled grade at the plant, so it cannot be disabled. */
export type ProductUse =
  | 'profile'
  | 'plan'
  | 'signal'
  | 'demand_status'
  | 'loss_accounting';

const IN_FORCE = `("effective_to" IS NULL OR "effective_to" > now())`;

/**
 * Every place a later edit runs `assertPlantProduct` on (P5 review M12): approved profiles and plan slices, signals
 * in force, approved demand statuses in force, approved `loss_accounting` versions in force naming it as the
 * accounting product.
 */
const USES_SQL =
  `SELECT 'profile' AS "use" WHERE EXISTS (SELECT 1 FROM "production_profiles" ` +
  `WHERE "tenant_id" = $1 AND "product_id" = $2 AND "state" = 'approved') ` +
  `UNION ALL SELECT 'plan' WHERE EXISTS (SELECT 1 FROM "plan_product_slices" ` +
  `WHERE "tenant_id" = $1 AND "product_id" = $2 AND "is_approved") ` +
  `UNION ALL SELECT 'signal' WHERE EXISTS (SELECT 1 FROM "signals" ` +
  `WHERE "tenant_id" = $1 AND "product_id" = $2 AND ${IN_FORCE}) ` +
  `UNION ALL SELECT 'demand_status' WHERE EXISTS (SELECT 1 FROM "demand_statuses" ` +
  `WHERE "tenant_id" = $1 AND "product_id" = $2 AND "state" = 'approved' AND ${IN_FORCE}) ` +
  `UNION ALL SELECT 'loss_accounting' WHERE EXISTS (SELECT 1 FROM "accounting_policies" ` +
  `WHERE "tenant_id" = $1 AND "policy_kind" = 'loss_accounting' AND "approved_at" IS NOT NULL ` +
  `AND "body" ->> 'accountingProductId' = $2::text AND ${IN_FORCE})`;

/**
 * 5.3a (F1): a plant enables the organisation grades it makes (`plant_products`). Enabling is idempotent; a
 * plant product needs no enabling (422 `PRODUCT_IS_PLANT_PRODUCT`). Disabling is refused while anything in
 * `USES_SQL` uses the grade (409 `PRODUCT_IN_USE`, `details.uses`).
 */
@Injectable()
export class ProductEnablementService {
  constructor(
    @InjectEntityManager() private readonly manager: EntityManager,
    private readonly reads: ProductsV2Service,
  ) {}

  async enable(context: RequestContext, id: string): Promise<ProductV2View> {
    const stamp = writerStamp(context);
    return this.manager.transaction(async (manager) => {
      await this.organisationGrade(context, id, manager);
      await manager.query(
        `INSERT INTO "plant_products" ("tenant_id", "product_id", "enabled_by", "created_by", "updated_by", "row_version") ` +
          `VALUES ($1, $2, $3, $3, $3, 1) ON CONFLICT ON CONSTRAINT "UQ_plant_products_product" DO NOTHING`,
        [stamp.tenantId, id, stamp.actorId],
      );
      return this.reads.view(context, id, manager);
    });
  }

  async disable(context: RequestContext, id: string): Promise<void> {
    const stamp = writerStamp(context);
    await this.manager.transaction(async (manager) => {
      await this.organisationGrade(context, id, manager);
      const rows = await manager.query<Array<{ use: ProductUse }>>(USES_SQL, [
        stamp.tenantId,
        id,
      ]);
      if (rows.length > 0) {
        throw new ConflictException({
          code: 'PRODUCT_IN_USE',
          message:
            'an approved profile, plan, demand status or loss-accounting policy, or a signal, uses this grade, so it stays enabled',
          details: { uses: rows.map((row) => row.use) },
        });
      }
      await manager.query(
        `DELETE FROM "plant_products" WHERE "tenant_id" = $1 AND "product_id" = $2`,
        [stamp.tenantId, id],
      );
    });
  }

  /** An organisation product the plant sees (404 otherwise; 422 for a plant product). */
  private async organisationGrade(
    context: RequestContext,
    id: string,
    manager: EntityManager,
  ): Promise<Product> {
    const product = await this.reads.find(context, id, manager);
    if (product.tenantId) {
      throw new UnprocessableEntityException({
        code: 'PRODUCT_IS_PLANT_PRODUCT',
        message: 'only organisation grades are enabled per plant',
      });
    }
    return product;
  }
}
