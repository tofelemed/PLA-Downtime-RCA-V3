import { Column, Entity, Unique } from 'typeorm';
import { TenantScopedEntity } from '../../../../../common/entities/tenant-scoped.entity';

/**
 * The newest accepted delivery of one connection, message type and unit (migration GatewayFeedMonitoring, P3 3.7):
 * written by `recordArrival` after every accepted gateway envelope, read by the connection view's `lastMessages`.
 * Rows of the dropped `gateway_status` type (unit code '') may remain from before 12 Dec 2026 and are not read.
 * `last_event_id` is the message's `event_id`; `messages` is a running count. The unique key also serves the per-connection reads.
 */
@Entity('gateway_feed_arrivals')
@Unique('UQ_gateway_feed_arrivals', [
  'tenantId',
  'connectionId',
  'messageType',
  'unitCode',
])
export class GatewayFeedArrival extends TenantScopedEntity {
  @Column({ name: 'connection_id', type: 'uuid' })
  connectionId: string;

  @Column({ name: 'message_type', type: 'varchar', length: 32 })
  messageType: string;

  @Column({ name: 'unit_code', type: 'varchar', length: 64 })
  unitCode: string;

  @Column({ name: 'last_received_at', type: 'timestamptz' })
  lastReceivedAt: Date;

  @Column({ name: 'last_published_at', type: 'timestamptz' })
  lastPublishedAt: Date;

  @Column({ name: 'last_event_id', type: 'varchar', length: 96 })
  lastEventId: string;

  /** a bigint: delivered as text */
  @Column({ name: 'messages', type: 'bigint', default: 0 })
  messages: string;
}
