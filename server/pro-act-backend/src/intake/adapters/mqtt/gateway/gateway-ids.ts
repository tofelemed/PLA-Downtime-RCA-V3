import { payloadHash } from '../../../envelope/envelope-validator';
import { GatewayMessageTypeName } from './message-types/message-type';

/**
 * Identities of a gateway message (06 §4.3, P3-3). The content hash covers every field except `published_at`, so a
 * resend after a gateway restart keeps its message id (a duplicate), while the same revision with other content
 * gets a fresh id and reaches the ordering rule (`order_conflict`).
 */
const ID_PREFIX: Readonly<
  Record<Exclude<GatewayMessageTypeName, 'gateway_status'>, string>
> = {
  pla_declared: 'pla',
  downtime_stop: 'downtime',
  measurement: 'measurement',
};

/** `sha256:<64 hex>` of the canonical JSON of the message without `published_at`. */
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
  type: Exclude<GatewayMessageTypeName, 'gateway_status'>,
  eventId: string,
  revision: number | string,
  contentHash: string,
): string {
  return `${ID_PREFIX[type]}:${eventId}:${revision}:${hashPart(contentHash, 32)}`;
}

/** `status:<gateway_id>:<boot_id>:<published_at>:<32 hex>`: every heartbeat is its own delivery. */
export function gatewayStatusMessageId(
  status: { gatewayId: string; bootId: string; publishedAt: string },
  contentHash: string,
): string {
  return `status:${status.gatewayId}:${status.bootId}:${status.publishedAt}:${hashPart(contentHash, 32)}`;
}
