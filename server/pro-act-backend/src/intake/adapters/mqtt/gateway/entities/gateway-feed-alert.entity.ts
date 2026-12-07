import { Check, Column, Entity, Index, Unique } from 'typeorm';
import { TenantScopedEntity } from '../../../../../common/entities/tenant-scoped.entity';

/** What a feed alert is about (06 §4.3 heartbeat rule, I15 PLA monitoring). */
export const FEED_ALERT_KINDS = [
  'gateway_offline',
  'pla_missing',
  'pla_unconfirmed',
] as const;
export type FeedAlertKind = (typeof FEED_ALERT_KINDS)[number];

/**
 * One feed condition of a gateway connection (migration GatewayFeedMonitoring, P3 3.7): raised once per
 * `dedupe_key` by the feed monitor (the unique key makes a rerun add nothing), cleared (`cleared_at`) when the
 * condition is gone or aged out of the look-back (`detail.clearedReason`: `condition_gone` / `aged_out`), re-opened
 * when the condition recurs. `unit_code` is '' for a gateway alert; `production_date` / `shift_name` name the shift of a
 * missing PLA (and of an unconfirmed one when its source facts carry them); `event_id` is the unconfirmed PLA event;
 * `gateway_id` the offline gateway.
 */
@Entity('gateway_feed_alerts')
@Unique('UQ_gateway_feed_alerts_key', ['tenantId', 'connectionId', 'dedupeKey'])
/** open alerts of a connection, newest raised first (keyset; migration OpenQuarantineAndAlertIndexes) */
@Index(
  'IDX_gateway_feed_alerts_open_raised',
  ['tenantId', 'connectionId', 'raisedAt', 'id'],
  { where: `"cleared_at" IS NULL` },
)
@Check(
  'CHK_gateway_feed_alerts_kind',
  `"kind" IN ('gateway_offline', 'pla_missing', 'pla_unconfirmed')`,
)
export class GatewayFeedAlert extends TenantScopedEntity {
  @Column({ name: 'connection_id', type: 'uuid' })
  connectionId: string;

  @Column({ name: 'kind', type: 'varchar', length: 24 })
  kind: FeedAlertKind;

  @Column({ name: 'dedupe_key', type: 'varchar', length: 200 })
  dedupeKey: string;

  /** '' for a gateway alert */
  @Column({ name: 'unit_code', type: 'varchar', length: 64 })
  unitCode: string;

  /** a plant date `YYYY-MM-DD` */
  @Column({ name: 'production_date', type: 'date', nullable: true })
  productionDate: string | null;

  @Column({ name: 'shift_name', type: 'varchar', length: 64, nullable: true })
  shiftName: string | null;

  @Column({ name: 'event_id', type: 'uuid', nullable: true })
  eventId: string | null;

  @Column({ name: 'gateway_id', type: 'varchar', length: 64, nullable: true })
  gatewayId: string | null;

  @Column({ name: 'due_at', type: 'timestamptz' })
  dueAt: Date;

  @Column({ name: 'raised_at', type: 'timestamptz' })
  raisedAt: Date;

  @Column({ name: 'cleared_at', type: 'timestamptz', nullable: true })
  clearedAt: Date | null;

  @Column({ name: 'detail', type: 'jsonb', default: () => "'{}'" })
  detail: Record<string, unknown>;
}
