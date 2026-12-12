import { EntityManager } from 'typeorm';
import {
  GATEWAY_MESSAGE_TYPE_NAMES,
  GatewayMessageTypeName,
} from '../../intake/adapters/mqtt/gateway/message-types/message-type';

/** The last accepted message of one type on a connection (newest across its units) and how many arrived. */
export interface ConnectionLastMessageV2View {
  messageType: GatewayMessageTypeName;
  /** ISO instant the newest accepted message of this type was received */
  receivedAt: string;
  /** accepted messages of this type since the connection's first one, all units together */
  count: number;
}

/**
 * One row per connection and message type of a page from `gateway_feed_arrivals` (written by `recordArrival` after
 * each accepted gateway message), on its unique key (tenant, connection, type, unit). Rows of the dropped
 * `gateway_status` type are left out.
 */
const LAST_MESSAGES_SQL = `SELECT "connection_id"::text AS "connectionId", "message_type" AS "messageType",
    max("last_received_at") AS "receivedAt", sum("messages")::bigint AS "count"
  FROM "gateway_feed_arrivals"
 WHERE "tenant_id" = $1 AND "connection_id" = ANY($2::uuid[]) AND "message_type" = ANY($3::varchar[])
 GROUP BY "connection_id", "message_type"
 ORDER BY "connection_id", "message_type"`;

interface LastMessageRow {
  connectionId: string;
  messageType: GatewayMessageTypeName;
  receivedAt: Date;
  /** a bigint: delivered as text */
  count: string | number;
}

/** The last message per type of each connection id, in one query; a connection without arrivals is absent. */
export async function lastMessagesOf(
  manager: EntityManager,
  tenantId: string,
  connectionIds: readonly string[],
): Promise<Map<string, ConnectionLastMessageV2View[]>> {
  const byConnection = new Map<string, ConnectionLastMessageV2View[]>();
  if (connectionIds.length === 0) return byConnection;
  const rows: LastMessageRow[] = await manager.query(LAST_MESSAGES_SQL, [
    tenantId,
    [...connectionIds],
    [...GATEWAY_MESSAGE_TYPE_NAMES],
  ]);
  for (const row of rows) {
    const list = byConnection.get(row.connectionId) ?? [];
    list.push({
      messageType: row.messageType,
      receivedAt: new Date(row.receivedAt).toISOString(),
      count: Number(row.count),
    });
    byConnection.set(row.connectionId, list);
  }
  return byConnection;
}
