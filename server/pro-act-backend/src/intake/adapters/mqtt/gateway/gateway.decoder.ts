import { Logger } from '@nestjs/common';
import { appConfig } from '../../../../config/app-config';
import { CanonicalEnvelope } from '../../../envelope/canonical-envelope';
import {
  decodeFailure,
  DecodeFailure,
  DecodeInput,
  DecodeResult,
  ProfileDecoder,
} from '../decode-result';
import { parsePacket, ParsedPacket } from '../decode-stages';
import { buildEnvelope } from '../envelope-base';
import { gatewayProfileOf } from './gateway-profile';
import {
  checkFutureInstants,
  checkPublishedAge,
  gatewayTimeRulesOf,
} from './gateway-time-rules';
import { GatewayTopicRoute, gatewayTypeOfTopic } from './gateway-topic';
import { measurementProblem } from './measurement-checks';
import { FieldProblem } from './message-types/field-reader';
import { GatewayMessageType } from './message-types/message-type';
import { GATEWAY_MESSAGE_TYPES } from './message-types/registry';

/**
 * Decoder of `payloadProfile.kind = 'gateway'`. Stages in order, each a typed quarantine: `pla`, `downtime` or
 * `measurement/<unit>` under the connection's prefix (`TOPIC_SHAPE`; the subscribed filters are exactly these, so
 * the transport allowlist refuses the same topics) / size / JSON object (`parsePacket`) → the message read by its type (`SCHEMA_INVALID` naming the field: a required field missing or of
 * the wrong type, a time without offset, an impossible date, an end not after its start, …; a `measurement` still
 * passes its contract 1.0 stages first, `measurementProblem`) → no instant more than `MQTT_MAX_FUTURE_SKEW_SECONDS`
 * ahead of the receive time (`FUTURE_TIMESTAMP`; a measurement's `published_at` also not stale) → one canonical
 * envelope. `pla` and `downtime` are the flat, tolerant messages of `docs/MQTT_PAYLOADS_FOR_OT.md`: fields the
 * parser does not read are ignored, and the content hash covers only the fields it reads.
 * A decode never throws: a message the host cannot acknowledge would be redelivered for ever (a poison message), so
 * anything else that fails while the envelope is built is quarantined `SCHEMA_INVALID` too, and logged as an error
 * with its stack, so a defect does not pass for a source failure.
 */
export const gatewayDecoder: ProfileDecoder = {
  kind: 'gateway',
  decode(input: DecodeInput): DecodeResult {
    const packet = parsePacket(input);
    if ('ok' in packet) return topicShapeOf(input, packet);
    try {
      return decodeParsed(input, packet);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      logBackstop(input, reason, error);
      const detail = `message could not be read: ${reason}`;
      return decodeFailure('SCHEMA_INVALID', detail, packet.rawRef);
    }
  },
};

/** The only error this decoder logs: a contract failure is the source's, a throw after the read stage is ours. */
const logger = new Logger('GatewayDecoder');

function logBackstop(input: DecodeInput, reason: string, error: unknown): void {
  logger.error(
    `MQTT connection ${input.connection.connectionId}: ${input.topic}: ${reason} — quarantined SCHEMA_INVALID, but a readable message must decode (a code defect or a broken stored profile)`,
    error instanceof Error ? error.stack : undefined,
  );
}

function topicRouteOf(input: DecodeInput): GatewayTopicRoute | string {
  const { topicPrefix } = gatewayProfileOf(
    input.connection.config.payloadProfile,
  );
  return gatewayTypeOfTopic(input.topic, topicPrefix);
}

/**
 * A topic outside the subscribed filters is, for a gateway connection, a topic that is not `pla`, `downtime` or
 * `measurement/<unit>` under its prefix: `TOPIC_SHAPE` naming why. Any other transport failure stays as it is.
 */
function topicShapeOf(
  input: DecodeInput,
  failure: DecodeFailure,
): DecodeFailure {
  if (failure.code !== 'TOPIC_NOT_ALLOWED') return failure;
  const route = topicRouteOf(input);
  return typeof route === 'string'
    ? decodeFailure('TOPIC_SHAPE', route, failure.rawPayloadRef)
    : failure;
}

function decodeParsed(input: DecodeInput, packet: ParsedPacket): DecodeResult {
  const route = topicRouteOf(input);
  if (typeof route === 'string') {
    return decodeFailure('TOPIC_SHAPE', route, packet.rawRef);
  }
  const legacy = legacyProblem(packet, route);
  if (legacy) return legacy;
  const type = GATEWAY_MESSAGE_TYPES[route.type];
  const message = readMessage(type, packet);
  if ('ok' in message) return message;
  const late = timeProblem(input, packet, type, message.value);
  if (late) return late;
  const envelope = envelopeOf(input, packet, type, message.value);
  return { ok: true, envelope };
}

/** A `measurement` message's contract 1.0 stages; null for the flat types. */
function legacyProblem(
  packet: ParsedPacket,
  route: GatewayTopicRoute,
): DecodeFailure | null {
  if (route.type !== 'measurement') return null;
  const problem = measurementProblem(packet.json, route);
  return problem
    ? decodeFailure(problem.code, problem.detail, packet.rawRef)
    : null;
}

/**
 * An instant too far ahead (`FUTURE_TIMESTAMP`), then a measurement's stale `published_at` (`STALE_TIMESTAMP`; a
 * `published_at` a flat message still carries is an unread field, so ignored).
 */
function timeProblem(
  input: DecodeInput,
  packet: ParsedPacket,
  type: GatewayMessageType<unknown>,
  message: unknown,
): DecodeFailure | null {
  const rules = gatewayTimeRulesOf(appConfig());
  const instants = type.instantsOf(message, packet.json);
  const future = checkFutureInstants(instants, input.receivedAt, rules);
  const check =
    future.ok && type.name === 'measurement'
      ? checkPublishedAge(packet.json, input.receivedAt, rules)
      : future;
  return check.ok
    ? null
    : decodeFailure(check.code, check.detail, packet.rawRef);
}

/** The typed message, or `SCHEMA_INVALID` naming the field the type could not read. */
function readMessage(
  type: GatewayMessageType<unknown>,
  packet: ParsedPacket,
): { value: unknown } | DecodeFailure {
  try {
    return { value: type.parse(packet.json) };
  } catch (error) {
    if (!(error instanceof FieldProblem)) throw error;
    return decodeFailure('SCHEMA_INVALID', error.message, packet.rawRef);
  }
}

function envelopeOf(
  input: DecodeInput,
  packet: ParsedPacket,
  type: GatewayMessageType<unknown>,
  message: unknown,
): CanonicalEnvelope {
  const parts = type.envelopeParts(message, {
    topic: input.topic,
    receivedAt: input.receivedAt,
    contentHash: type.contentHash(message, packet.json),
  });
  const bootId = packet.json.boot_id;
  return buildEnvelope(
    input,
    packet,
    {
      bootId: typeof bootId === 'string' ? bootId : null,
      seq: null,
      source: null,
    },
    parts,
  );
}
