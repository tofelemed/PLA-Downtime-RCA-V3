import { GatewayMessageTypeName } from './message-types/message-type';

/**
 * Identities of a gateway message. Each type's content hash covers what identifies its content — the fields the
 * flat `pla` / `downtime` parsers read (never an extra OT field) — so a resend keeps its message id (a duplicate),
 * while the same revision with other content gets a fresh id and reaches the ordering rule (`order_conflict`).
 */
const ID_PREFIX: Readonly<Record<GatewayMessageTypeName, string>> = {
  pla_declared: 'pla',
  downtime_stop: 'downtime',
};

/** The first `length` hex characters of a `sha256:<hex>` hash. */
export function hashPart(contentHash: string, length: number): string {
  return contentHash.slice(7, 7 + length);
}

/** `<pla|downtime>:<event_id>:<revision>:<32 hex of the content hash>`. */
export function gatewayMessageId(
  type: GatewayMessageTypeName,
  eventId: string,
  revision: number | string,
  contentHash: string,
): string {
  return `${ID_PREFIX[type]}:${eventId}:${revision}:${hashPart(contentHash, 32)}`;
}
