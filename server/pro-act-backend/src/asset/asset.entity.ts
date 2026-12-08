import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  VersionColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Tenant } from '../tenant/tenant.entity';
import { Unit } from '../unit/unit.entity';

@Entity('assets')
@Index('IDX_assets_tenant_unit', ['tenantId', 'unitId'])
@Index('IDX_assets_tenant_code', ['tenantId', 'code'])
@Index('IDX_assets_unit', ['unitId'])
export class Asset {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'code', type: 'varchar', length: 50 })
  code: string;

  @Column({ name: 'name', type: 'varchar', length: 255 })
  name: string;

  /** The unit of the plant the asset belongs to (P7 7.1, F12: a real unit, `FK_assets_unit`). */
  @Column({ name: 'unit_id', type: 'uuid' })
  unitId: string;

  @ManyToOne(() => Unit, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'unit_id', foreignKeyConstraintName: 'FK_assets_unit' })
  unit?: Unit;

  @Column({ name: 'description', type: 'text', nullable: true })
  description?: string;

  @Column({ name: 'asset_type', type: 'varchar', length: 50, nullable: true })
  assetType?: string;

  @Column({
    name: 'manufacturer',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  manufacturer?: string;

  @Column({ name: 'model', type: 'varchar', length: 255, nullable: true })
  model?: string;

  @Column({
    name: 'serial_number',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  serialNumber?: string;

  @Column({ name: 'criticality', type: 'varchar', length: 50, nullable: true })
  criticality?: string;

  @Column({ name: 'status', type: 'varchar', length: 50, nullable: true })
  status?: string;

  @Column({ name: 'location', type: 'varchar', length: 255, nullable: true })
  location?: string;

  @Column({ name: 'installation_date', type: 'timestamptz', nullable: true })
  installationDate?: Date | null;

  @Column({
    name: 'last_maintenance_date',
    type: 'timestamptz',
    nullable: true,
  })
  lastMaintenanceDate?: Date | null;

  @Column({
    name: 'next_maintenance_date',
    type: 'timestamptz',
    nullable: true,
  })
  nextMaintenanceDate?: Date | null;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @ManyToOne(() => Tenant)
  @JoinColumn({ name: 'tenant_id' })
  tenant?: Tenant;

  @Column({
    name: 'organization_id',
    type: 'varchar',
    length: 36,
    nullable: true,
  })
  organizationId?: string;

  /** When the asset was retired (v2 master data); null = active. Retired assets keep their history. */
  @Column({ name: 'retired_at', type: 'timestamptz', nullable: true })
  retiredAt?: Date | null;

  /** Optimistic concurrency version (If-Match on v2 master-data changes) */
  @VersionColumn({ name: 'row_version', default: 1 })
  rowVersion: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
