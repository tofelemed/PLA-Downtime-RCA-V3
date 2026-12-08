import { Column, Entity, Index } from 'typeorm';
import { TenantScopedEntity } from '../../common/entities/tenant-scoped.entity';

/**
 * Site of a tenant (spec §3.1 hierarchy, CAL01). Today a tenant is one plant, so every tenant has exactly one
 * default site (created by the `Calendars` migration, or on first use for tenants created later). A site stores
 * no zone or day start: the zone is the plant's (Task 1.4) and the day start the calendar version's in force
 * (Task 1.5); their copies were dropped in Phase 8 (`DropDuplicateTimeColumns`).
 */
@Entity('sites')
@Index('UQ_sites_default_per_tenant', ['tenantId'], {
  unique: true,
  where: '"is_default"',
})
@Index('UQ_sites_tenant_name', ['tenantId', 'name'], { unique: true })
export class Site extends TenantScopedEntity {
  @Column({ name: 'organization_id', type: 'uuid', nullable: true })
  organizationId: string | null;

  @Column({ name: 'name', type: 'varchar', length: 255 })
  name: string;

  @Column({ name: 'is_default', type: 'boolean', default: false })
  isDefault: boolean;
}
