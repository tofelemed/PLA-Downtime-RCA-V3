import { Check, Column, Entity, Unique } from 'typeorm';
import { TenantScopedEntity } from '../../../../../common/entities/tenant-scoped.entity';
import { GATEWAY_STATES } from '../message-types/gateway-status';

export type GatewayState = (typeof GATEWAY_STATES)[number];

/**
 * The last known state of one gateway on one connection (06 §3.4, migration GatewayStatusAndPointIssues): written by
 * the `gateway_status` handler, read by the feed monitor (3.7) and the connection's gateway health (3.10). Feed
 * health only, never a stop. `received_at` is the last heartbeat's packet receive time (a Last Will leaves it), from
 * which "offline after 3 × `heartbeat_interval_s`" counts; `offline_since` is the receive time of the first Last Will
 * of the boot that went offline. The unique key also serves the per-connection reads.
 */
@Entity('gateway_status')
@Unique('UQ_gateway_status_connection_gateway', [
  'tenantId',
  'connectionId',
  'gatewayId',
])
@Check('CHK_gateway_status_state', `"state" IN ('ONLINE', 'OFFLINE')`)
@Check(
  'CHK_gateway_status_heartbeat_interval',
  '"heartbeat_interval_s" BETWEEN 10 AND 300',
)
export class GatewayStatus extends TenantScopedEntity {
  @Column({ name: 'connection_id', type: 'uuid' })
  connectionId: string;

  @Column({ name: 'gateway_id', type: 'varchar', length: 64 })
  gatewayId: string;

  @Column({ name: 'boot_id', type: 'varchar', length: 64 })
  bootId: string;

  @Column({ name: 'state', type: 'varchar', length: 8 })
  state: GatewayState;

  /** the last heartbeat's `published_at` (a first row from a Last Will: the Will's) */
  @Column({ name: 'published_at', type: 'timestamptz' })
  publishedAt: Date;

  /** the last heartbeat's packet receive time (a first row from a Last Will: the Will's) */
  @Column({ name: 'received_at', type: 'timestamptz' })
  receivedAt: Date;

  @Column({ name: 'heartbeat_interval_s', type: 'int' })
  heartbeatIntervalS: number;

  @Column({ name: 'pi_connected', type: 'boolean', nullable: true })
  piConnected: boolean | null;

  @Column({ name: 'buffered_messages', type: 'int', nullable: true })
  bufferedMessages: number | null;

  @Column({ name: 'offline_since', type: 'timestamptz', nullable: true })
  offlineSince: Date | null;
}
