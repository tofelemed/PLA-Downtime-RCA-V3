import { Counter, Histogram } from 'prom-client';
import { metricsRegistry } from '../../../../../common/metrics/metrics';
import { AcceptStatus } from '../../../../intake.types';

const received = new Counter({
  name: 'mqtt_messages_received_total',
  help: 'MQTT gateway messages persisted, by connection and message type',
  labelNames: ['connection_id', 'message_type'] as const,
  registers: [metricsRegistry],
});

const quarantined = new Counter({
  name: 'mqtt_messages_quarantined_total',
  help: 'MQTT gateway messages quarantined at decode, by connection and failure code',
  labelNames: ['connection_id', 'code'] as const,
  registers: [metricsRegistry],
});

const orderConflicts = new Counter({
  name: 'mqtt_order_conflicts_total',
  help: 'MQTT gateway messages with the stored revision and other content, by connection',
  labelNames: ['connection_id'] as const,
  registers: [metricsRegistry],
});

const outOfOrder = new Counter({
  name: 'mqtt_out_of_order_total',
  help: 'MQTT gateway messages older than the stored revision (stale), by connection',
  labelNames: ['connection_id'] as const,
  registers: [metricsRegistry],
});

const duplicates = new Counter({
  name: 'mqtt_duplicates_total',
  help: 'MQTT gateway messages delivered again (same message id or same content), by connection',
  labelNames: ['connection_id'] as const,
  registers: [metricsRegistry],
});

const deliveryLag = new Histogram({
  name: 'mqtt_delivery_lag_seconds',
  help: 'Seconds from a gateway message published_at to its receipt, by message type',
  labelNames: ['message_type'] as const,
  buckets: [1, 5, 15, 60, 300, 1800, 3600, 86400],
  registers: [metricsRegistry],
});

/** One persisted delivery of a gateway connection, as the persister saw it. */
export interface GatewayPersist {
  connectionId: string;
  /** null when the packet failed to decode */
  messageType: string | null;
  status: AcceptStatus | 'quarantined';
  /** the decode failure code of a quarantined packet */
  code?: string;
  publishedAt?: Date;
  receivedAt: Date;
}

/**
 * The intake metrics of one gateway delivery (I15): every persist counts as received; a decode quarantine counts
 * by its code; `stale` counts as out of order, `conflict` as an order conflict, a repeated message id or content
 * as a duplicate; the delivery lag (receipt − `published_at`) is observed when the message carried `published_at`.
 */
export function recordGatewayPersist(input: GatewayPersist): void {
  const connection = { connection_id: input.connectionId };
  const messageType = input.messageType ?? 'unknown';
  received.inc({ ...connection, message_type: messageType });
  if (input.status === 'quarantined') {
    quarantined.inc({ ...connection, code: input.code ?? 'unknown' });
  } else if (input.status === 'stale') {
    outOfOrder.inc(connection);
  } else if (input.status === 'conflict') {
    orderConflicts.inc(connection);
  } else if (
    input.status === 'duplicate' ||
    input.status === 'duplicate_content'
  ) {
    duplicates.inc(connection);
  }
  if (input.publishedAt) {
    const lagSeconds =
      (input.receivedAt.getTime() - input.publishedAt.getTime()) / 1000;
    deliveryLag.observe({ message_type: messageType }, Math.max(0, lagSeconds));
  }
}
