import { payloadHash } from '../../../envelope/envelope-validator';
import { GatewayMessageTypeName } from './message-types/message-type';

/**
 * Identities of a gateway message. Each type's content hash covers what identifies its content — the fields the
 * flat `pla` / `downtime` parsers read (never an extra OT field), or a contract 1.0 `measurement` without
 * `published_at` — so a resend keeps its message id (a duplicate), while the same revision with other content gets a
 * fresh id and reaches the ordering rule (`order_conflict`).
 */
const ID_PREFIX: Readonly<Record<GatewayMessageTypeName, string>> = {
  pla_declared: 'pla',
  downtime_stop: 'downtime',
  measurement: 'measurement',
};

/** `sha256:<64 hex>` of the canonical JSON of a `measurement` message without `published_at` (06 §4.3). */
export function gatewayContentHash(json: Record<string, unknown>): string {
  const content: Record<string, unknown> = { ...json };
  delete content.published_at;
  return payloadHash(content);
}

/** The first `length` hex characters of a `sha256:<hex>` hash. */
export function hashPart(contentHash: string, length: number): string {
  return contentHash.slice(7, 7 + length);
}

/** `<pla|downtime|measurement>:<event_id>:<revision>:<32 hex of the content hash>`. */
export function gatewayMessageId(
  type: GatewayMessageTypeName,
  eventId: string,
  revision: number | string,
  contentHash: string,
): string {
  return `${ID_PREFIX[type]}:${eventId}:${revision}:${hashPart(contentHash, 32)}`;
}
