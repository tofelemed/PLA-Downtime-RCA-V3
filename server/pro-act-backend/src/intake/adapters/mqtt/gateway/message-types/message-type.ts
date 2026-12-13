import { EnvelopeParts } from '../../envelope-base';

/**
 * One message type the gateway decoder reads: its topic level and how a message becomes the parts of one canonical
 * envelope: the flat OT messages `pla` and `downtime` of `docs/MQTT_PAYLOADS_FOR_OT.md` (12 Dec 2026). The registry
 * (`registry.ts`) holds them.
 */
export const GATEWAY_MESSAGE_TYPE_NAMES = [
  'pla_declared',
  'downtime_stop',
] as const;
export type GatewayMessageTypeName =
  (typeof GATEWAY_MESSAGE_TYPE_NAMES)[number];

/** What the decoder knows of the packet beyond the message. */
export interface GatewayEnvelopeContext {
  topic: string;
  receivedAt: Date;
  /** the type's `contentHash` of the message: the identity of its content (duplicate vs conflict) */
  contentHash: string;
}

/** An instant of a message with its JSON path, for the future-time rule. */
export interface MessageInstant {
  path: string;
  value: string;
}

export interface GatewayMessageType<T> {
  name: GatewayMessageTypeName;
  topicSuffix: 'pla' | 'downtime';
  /** whether the gateway publishes it retained (none of the types read) */
  retained: boolean;
  /** where its format is defined: the OT document section */
  schemaId: string;
  /** The typed message of a JSON object; validates while it reads and throws a `FieldProblem` naming the field. */
  parse(json: Record<string, unknown>): T;
  /** `sha256:<hex>` of the content that identifies a revision (never a field the parser does not read) */
  contentHash(message: T, json: Record<string, unknown>): string;
  /** every instant of the message, checked against the receive time */
  instantsOf(message: T, json: Record<string, unknown>): MessageInstant[];
  envelopeParts(message: T, context: GatewayEnvelopeContext): EnvelopeParts;
}

/** A value with its unit of measure. */
export interface GatewayQuantity {
  value: number;
  uom: string;
}

/** The identity fields every PLA and downtime message carries. */
export interface GatewayEventFields {
  eventId: string;
  eventRevision: number;
  unitCode: string;
}

/** A canonical UTC instant (`…T02:30:00.000Z`) of a time with an offset. */
export function utcInstant(instant: string): string {
  return new Date(instant).toISOString();
}

/** `sourceControls.mqtt` facts of a PLA or downtime envelope. */
export function eventControls(
  messageType: GatewayMessageTypeName,
  message: GatewayEventFields,
  contentHash: string,
): Record<string, unknown> {
  return {
    messageType,
    eventId: message.eventId,
    unitCode: message.unitCode,
    contentHash,
  };
}
