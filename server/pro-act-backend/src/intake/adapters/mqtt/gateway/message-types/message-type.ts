import { EnvelopeParts } from '../../envelope-base';

/**
 * One message type of contract 1.0 (06 §1.1): its topic level, its schema and how a validated message becomes the
 * parts of one canonical envelope. The registry (`registry.ts`) holds the four.
 */
export const GATEWAY_MESSAGE_TYPE_NAMES = [
  'pla_declared',
  'downtime_stop',
  'measurement',
  'gateway_status',
] as const;
export type GatewayMessageTypeName =
  (typeof GATEWAY_MESSAGE_TYPE_NAMES)[number];

/** The `schema_version` every message of contract 1.0 carries. */
export const GATEWAY_SCHEMA_VERSION = '1.0';

/** What the decoder knows of the packet beyond the message. */
export interface GatewayEnvelopeContext {
  topic: string;
  receivedAt: Date;
  /** `gatewayContentHash` of the message: every field except `published_at` (06 §4.3) */
  contentHash: string;
}

export interface GatewayMessageType<T> {
  name: GatewayMessageTypeName;
  topicSuffix: 'pla' | 'downtime' | 'measurement' | 'status';
  /** whether the topic carries `/<unit_code>` (only `measurement`) */
  unitLevel: boolean;
  /** whether the gateway publishes it retained (only `gateway_status`) */
  retained: boolean;
  /** the `$id` of its JSON Schema */
  schemaId: string;
  /** the typed message of a JSON object that passed the schema */
  parse(json: Record<string, unknown>): T;
  envelopeParts(message: T, context: GatewayEnvelopeContext): EnvelopeParts;
}

/** A value with its unit of measure (common `quantity`). */
export interface GatewayQuantity {
  value: number;
  uom: string;
}

/** PI provenance (06 §2.3), stored as sent; absent fields are null. */
export interface GatewayPiSource {
  dataArchive: string | null;
  afServer: string | null;
  afDatabase: string | null;
  elementPath: string | null;
  eventFrameTemplate: string | null;
  eventFrameId: string | null;
  points: string[];
}

/** The fields PLA, downtime and measurement messages share (06 §2). */
export interface GatewayEventEnvelope {
  schemaVersion: typeof GATEWAY_SCHEMA_VERSION;
  eventId: string;
  eventRevision: number;
  publishedAt: string;
  unitCode: string;
}

/** An instant of the contract (`Z` or `±HH:MM`) as the canonical UTC form (`…T02:30:00.000Z`). */
export function utcInstant(instant: string): string {
  return new Date(instant).toISOString();
}

/** `sourceControls.mqtt` facts of a PLA, downtime or measurement envelope. */
export function eventControls(
  messageType: GatewayMessageTypeName,
  message: GatewayEventEnvelope,
  contentHash: string,
): Record<string, unknown> {
  return {
    messageType,
    eventId: message.eventId,
    unitCode: message.unitCode,
    publishedAt: utcInstant(message.publishedAt),
    contentHash,
  };
}
