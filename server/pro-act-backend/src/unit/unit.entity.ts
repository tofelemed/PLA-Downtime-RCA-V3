import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Unique,
  Index,
  ManyToOne,
  JoinColumn,
  VersionColumn,
} from 'typeorm';
import { Site } from '../calendar/entities/site.entity';

/** A gate check as stored in `live_readiness` (the readiness check of the day the unit went live). */
export interface StoredReadinessCheck {
  id: string;
  stepId: string;
  label: string;
  status: string;
  detail: string;
  coverage: number | null;
}

/** `units.live_readiness`: how the unit went live (7.8): through the gate, with its checks, or by the migration. */
export interface UnitLiveReadiness {
  basis: 'gate' | 'migration';
  checks?: StoredReadinessCheck[];
}

@Entity('units')
@Unique('UQ_units_tenant_code', ['tenantId', 'code'])
export class Unit {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 255 })
  code: string;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ name: 'tenant_id', type: 'uuid' })
  tenantId: string;

  @Column({ name: 'organization_id', type: 'uuid', nullable: true })
  organizationId?: string;

  /** Site of the unit (plan 2.1); null = the tenant's default site */
  @Index('IDX_units_site_id')
  @Column({ name: 'site_id', type: 'uuid', nullable: true })
  siteId?: string | null;

  @ManyToOne(() => Site, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'site_id' })
  site?: Site | null;

  /** When the unit was retired (v2 master data); null = active. Retired units keep their history. */
  @Column({ name: 'retired_at', type: 'timestamptz', nullable: true })
  retiredAt?: Date | null;

  /** When the unit went live through the go-live gate (7.8, D-P7-10); null = not live. Retire and restore keep it. */
  @Column({ name: 'live_from', type: 'timestamptz', nullable: true })
  liveFrom?: Date | null;

  /** Who marked it live; null for the migration backfill (no FK, like every actor column) */
  @Column({ name: 'live_by', type: 'uuid', nullable: true })
  liveBy?: string | null;

  /** The gate's checks when it went live, or `{"basis":"migration"}` for a unit backfilled live (checks not run) */
  @Column({ name: 'live_readiness', type: 'jsonb', nullable: true })
  liveReadiness?: UnitLiveReadiness | null;
  /**
   * F01 (5.7a, decision 19): the unit's losses count in plant totals; false for a unit whose losses reach a counted
   * unit downstream (it feeds it), so the plant statement counts each loss once.
   */
  @Column({ name: 'counts_in_plant_total', type: 'boolean', default: true })
  countsInPlantTotal: boolean;

  /** Optimistic concurrency version (If-Match on v2 master-data changes) */
  @VersionColumn({ name: 'row_version', default: 1 })
  rowVersion: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
