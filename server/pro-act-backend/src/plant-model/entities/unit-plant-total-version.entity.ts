import {
  Check,
  Column,
  Entity,
  Exclusion,
  Index,
  JoinColumn,
  ManyToOne,
  Unique,
} from 'typeorm';
import { TenantScopedEntity } from '../../common/entities/tenant-scoped.entity';
import {
  VERSION_STATES,
  VersionState,
} from '../../domain/profiles/profile.types';
import { Unit } from '../../unit/unit.entity';

/**
 * P5 review I7 (F01, owner rule): whether a unit's losses count in plant totals, effective-dated and versioned per
 * unit like the rates — maker-checker (SuperAdmin self-approves), supersede, no overlapping approved version. A
 * report reads the version in force at its window's end; a month close each period's version. `units.counts_in_plant_total`
 * caches the version in force now.
 */
@Entity('unit_plant_total_versions')
@Index('IDX_approval_inbox_unit_plant_total_versions', { synchronize: false })
@Unique('UQ_unit_plant_total_versions_version', ['unitId', 'version'])
@Exclusion(
  'EX_unit_plant_total_versions_approved_no_overlap',
  `USING gist ("unit_id" WITH =, tstzrange("effective_from", "effective_to", '[)') WITH &&) ` +
    `WHERE ("state" = 'approved')`,
)
@Index('IDX_unit_plant_total_versions_tenant_unit', [
  'tenantId',
  'unitId',
  'effectiveFrom',
])
@Check(
  'CHK_unit_plant_total_versions_effective',
  '"effective_to" IS NULL OR "effective_to" > "effective_from"',
)
@Check(
  'CHK_unit_plant_total_versions_approved_at',
  `"state" <> 'approved' OR "approved_at" IS NOT NULL`,
)
export class UnitPlantTotalVersion extends TenantScopedEntity {
  @Column({ name: 'unit_id', type: 'uuid' })
  unitId: string;

  @ManyToOne(() => Unit, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'unit_id',
    foreignKeyConstraintName: 'FK_unit_plant_total_versions_unit',
  })
  unit?: Unit;

  @Column({ name: 'counts_in_plant_total', type: 'boolean' })
  countsInPlantTotal: boolean;

  @Column({ name: 'reason', type: 'text' })
  reason: string;

  @Column({ name: 'effective_from', type: 'timestamptz' })
  effectiveFrom: Date;

  @Column({ name: 'effective_to', type: 'timestamptz', nullable: true })
  effectiveTo: Date | null;

  @Column({ name: 'version', type: 'int' })
  version: number;

  @Column({
    name: 'state',
    type: 'enum',
    enum: VERSION_STATES,
    enumName: 'unit_plant_total_version_state',
    default: 'draft',
  })
  state: VersionState;

  @Column({ name: 'approved_by', type: 'uuid', nullable: true })
  approvedBy: string | null;

  @Column({ name: 'approved_at', type: 'timestamptz', nullable: true })
  approvedAt: Date | null;
}
