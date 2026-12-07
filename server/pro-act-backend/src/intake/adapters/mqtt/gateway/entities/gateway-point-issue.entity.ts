import { Check, Column, Entity, Unique } from 'typeorm';
import { TenantScopedEntity } from '../../../../../common/entities/tenant-scoped.entity';

/** Why a point of a measurement batch is listed: no signal bound to it, or a value in another unit. */
export const POINT_ISSUE_KINDS = ['unmapped', 'uom_mismatch'] as const;
export type PointIssueKind = (typeof POINT_ISSUE_KINDS)[number];

/**
 * A point of a connection's measurement batches that needs a person (06 §3.3, migration
 * GatewayStatusAndPointIssues): `unmapped` (no signal bound to the point, its samples not stored) or `uom_mismatch`
 * (stored `bad`, never converted). One row per point and issue: the unit code and delivered unit of the newest
 * batch, the first and last packet receive time and a running sample count. Read by the connection's gateway
 * health (3.10, open rows only); the unique key also serves the per-connection reads. Binding the point to a signal
 * sets `resolved_at` (P3 fix wave: the row and its unit code are kept for the unit check of later bindings); the
 * point listed again re-opens it.
 */
@Entity('gateway_point_issues')
@Unique('UQ_gateway_point_issues', [
  'tenantId',
  'connectionId',
  'point',
  'issue',
])
@Check(
  'CHK_gateway_point_issues_issue',
  `"issue" IN ('unmapped', 'uom_mismatch')`,
)
export class GatewayPointIssue extends TenantScopedEntity {
  @Column({ name: 'connection_id', type: 'uuid' })
  connectionId: string;

  @Column({ name: 'point', type: 'varchar', length: 128 })
  point: string;

  @Column({ name: 'unit_code', type: 'varchar', length: 64 })
  unitCode: string;

  @Column({ name: 'issue', type: 'varchar', length: 16 })
  issue: PointIssueKind;

  @Column({
    name: 'delivered_uom',
    type: 'varchar',
    length: 16,
    nullable: true,
  })
  deliveredUom: string | null;

  @Column({ name: 'first_seen', type: 'timestamptz' })
  firstSeen: Date;

  @Column({ name: 'last_seen', type: 'timestamptz' })
  lastSeen: Date;

  /** a bigint: delivered as text */
  @Column({ name: 'samples', type: 'bigint', default: 0 })
  samples: string;

  /** when a signal bound the point; null = open (listed in gateway health) */
  @Column({ name: 'resolved_at', type: 'timestamptz', nullable: true })
  resolvedAt: Date | null;
}
