import { Column, Entity, Index, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { TenantScopedEntity } from '../../common/entities/tenant-scoped.entity';
import { Product } from '../product.entity';

/**
 * An organisation grade a plant enabled (5.3a, F1; migration GradeCatalogue): profiles, plans, transition
 * standards and the gateway accept the plant's own products plus these. One row per plant and product; the
 * product index serves the FK (the unique leads with the tenant).
 */
@Entity('plant_products')
@Unique('UQ_plant_products_product', ['tenantId', 'productId'])
@Index('IDX_plant_products_product', ['productId'])
export class PlantProduct extends TenantScopedEntity {
  @Column({ name: 'product_id', type: 'uuid' })
  productId: string;

  @ManyToOne(() => Product, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'product_id',
    foreignKeyConstraintName: 'FK_plant_products_product',
  })
  product?: Product;

  @Column({ name: 'enabled_by', type: 'uuid', nullable: true })
  enabledBy: string | null;

  @Column({ name: 'enabled_at', type: 'timestamptz', default: () => 'now()' })
  enabledAt: Date;
}
