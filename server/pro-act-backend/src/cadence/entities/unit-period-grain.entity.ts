import { Check, Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { TenantScopedEntity } from '../../common/entities/tenant-scoped.entity';
import type { PeriodGrain } from '../../domain/cadence/period-grain';
import { EventReviewItem } from '../../production-event/revisions/event-review-item.entity';
import { Unit } from '../../unit/unit.entity';

export const CADENCE_ROW_STATES = [
  'proposed',
  'approved',
  'rejected',
  'superseded',
] as const;
export type CadenceRowState = (typeof CADENCE_ROW_STATES)[number];

/** How many periods and open revisions a request would rebuild, stored on its first row at request time (A22). */
export interface CadencePreview {
  fromDate: string;
  toDate: string | null;
  currentPeriods: number;
  openRevisions: number;
}

/**
 * A unit's PLA cadence (P4 4.2a, D-P4-2): from `from_date` its periods are built per shift or per production day.
 * Rows are requested and approved by two people; one request writes one or two rows (a day with an until date adds
 * the return row), sharing `request_id` and `until_date`. One approved and one proposed row per unit and date; an
 * approval supersedes the older approved row of the same date. The list keyset index (`from_date DESC, created_at
 * DESC`) is created by the migration.
 */
@Entity('unit_period_grains')
@Index('UQ_unit_period_grains_approved', ['tenantId', 'unitId', 'fromDate'], {
  unique: true,
  where: `"state" = 'approved'`,
})
@Index('UQ_unit_period_grains_proposed', ['tenantId', 'unitId', 'fromDate'], {
  unique: true,
  where: `"state" = 'proposed'`,
})
@Index('IDX_unit_period_grains_unit_date', { synchronize: false })
@Index('IDX_unit_period_grains_request', ['tenantId', 'requestId'])
@Index('IDX_unit_period_grains_review_item', ['reviewItemId'])
@Index('IDX_unit_period_grains_superseded_by', ['supersededById'])
@Check('CHK_unit_period_grains_grain', `"grain" IN ('shift','day')`)
@Check('CHK_unit_period_grains_reason', `length(trim("reason")) > 0`)
@Check(
  'CHK_unit_period_grains_state',
  `"state" IN ('proposed','approved','rejected','superseded')`,
)
export class UnitPeriodGrain extends TenantScopedEntity {
  @Column({ name: 'unit_id', type: 'uuid' })
  unitId: string;

  @ManyToOne(() => Unit, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'unit_id',
    foreignKeyConstraintName: 'FK_unit_period_grains_unit',
  })
  unit?: Unit;

  /** operational date from which the grain applies */
  @Column({ name: 'from_date', type: 'date' })
  fromDate: string;

  @Column({ name: 'grain', type: 'varchar', length: 8 })
  grain: PeriodGrain;

  @Column({ name: 'reason', type: 'text' })
  reason: string;

  @Column({ name: 'request_id', type: 'uuid' })
  requestId: string;

  /** the request's until date (exclusive), on each of its rows; null = open-ended */
  @Column({ name: 'until_date', type: 'date', nullable: true })
  untilDate: string | null;

  @Column({ name: 'state', type: 'varchar', length: 16 })
  state: CadenceRowState;

  @Column({ name: 'review_item_id', type: 'uuid', nullable: true })
  reviewItemId: string | null;

  @ManyToOne(() => EventReviewItem, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({
    name: 'review_item_id',
    foreignKeyConstraintName: 'FK_unit_period_grains_review_item',
  })
  reviewItem?: EventReviewItem | null;

  @Column({ name: 'approved_by', type: 'uuid', nullable: true })
  approvedBy: string | null;

  @Column({ name: 'approved_at', type: 'timestamptz', nullable: true })
  approvedAt: Date | null;

  @Column({ name: 'rejected_by', type: 'uuid', nullable: true })
  rejectedBy: string | null;

  @Column({ name: 'rejected_at', type: 'timestamptz', nullable: true })
  rejectedAt: Date | null;

  @Column({ name: 'rejection_reason', type: 'text', nullable: true })
  rejectionReason: string | null;

  @Column({ name: 'superseded_by_id', type: 'uuid', nullable: true })
  supersededById: string | null;

  @ManyToOne(() => UnitPeriodGrain, { onDelete: 'NO ACTION', nullable: true })
  @JoinColumn({
    name: 'superseded_by_id',
    foreignKeyConstraintName: 'FK_unit_period_grains_superseded_by',
  })
  supersededBy?: UnitPeriodGrain | null;

  /** the request-time rebuild preview, on the request's first row only (A22) */
  @Column({ name: 'preview', type: 'jsonb', nullable: true })
  preview: CadencePreview | null;
}
