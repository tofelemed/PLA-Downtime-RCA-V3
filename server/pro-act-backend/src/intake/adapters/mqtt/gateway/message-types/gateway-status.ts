import { GATEWAY_SCHEMAS } from '../contract/gateway-schemas';
import { gatewayStatusMessageId } from '../gateway-ids';
import { MessageReader } from './message-reader';
import {
  GATEWAY_SCHEMA_VERSION,
  GatewayEnvelopeContext,
  GatewayMessageType,
  utcInstant,
} from './message-type';

/** `gateway_status` (06 §3.4): retained online / offline state and heartbeat of one gateway; never a stop. */
export const GATEWAY_STATES =
  GATEWAY_SCHEMAS.gateway_status.properties.state.enum;

export interface GatewayStatusMessage {
  schemaVersion: typeof GATEWAY_SCHEMA_VERSION;
  messageType: 'gateway_status';
  gatewayId: string;
  bootId: string;
  state: (typeof GATEWAY_STATES)[number];
  publishedAt: string;
  heartbeatIntervalS: number;
  piConnected: boolean | null;
  bufferedMessages: number | null;
}

function parse(json: Record<string, unknown>): GatewayStatusMessage {
  const reader = new MessageReader(json);
  return {
    schemaVersion: GATEWAY_SCHEMA_VERSION,
    messageType: 'gateway_status',
    gatewayId: reader.string('gateway_id'),
    bootId: reader.string('boot_id'),
    state: reader.oneOf('state', GATEWAY_STATES),
    publishedAt: reader.string('published_at'),
    heartbeatIntervalS: reader.number('heartbeat_interval_s'),
    piConnected: reader.optionalBoolean('pi_connected'),
    bufferedMessages: reader.optionalNumber('buffered_messages'),
  };
}

/**
 * The instant a status counts from (06 §4.3): its `published_at`, or the receive time for `OFFLINE` (a Last Will
 * is registered at connect, so its `published_at` is the connect time). It is both the revision (ms) and
 * `observedAt`, so time-first and revision-first ordering agree.
 */
function effectiveAt(
  message: GatewayStatusMessage,
  context: GatewayEnvelopeContext,
): Date {
  return message.state === 'OFFLINE'
    ? context.receivedAt
    : new Date(message.publishedAt);
}

export const GATEWAY_STATUS: GatewayMessageType<GatewayStatusMessage> = {
  name: 'gateway_status',
  topicSuffix: 'status',
  unitLevel: false,
  retained: true,
  schemaId: GATEWAY_SCHEMAS.gateway_status.$id,
  parse,
  envelopeParts: (message, context) => {
    const at = effectiveAt(message, context);
    const publishedAt = utcInstant(message.publishedAt);
    const stateRef = `status:${message.gatewayId}`;
    return {
      messageId: gatewayStatusMessageId(
        { ...message, publishedAt },
        context.contentHash,
      ),
      sourceObjectId: stateRef,
      sourceRevision: String(at.getTime()),
      operation: 'observe',
      kind: 'state',
      observedAt: at.toISOString(),
      sourcePath: context.topic,
      values: { state: { stateRef, value: message.state } },
      quality: { status: 'good' },
      controls: {
        messageType: 'gateway_status',
        gatewayId: message.gatewayId,
        unitCode: null,
        publishedAt,
        contentHash: context.contentHash,
      },
    };
  },
};
