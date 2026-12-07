import { Logger } from '@nestjs/common';
import { appConfig } from '../../../../config/app-config';
import { CanonicalEnvelope } from '../../../envelope/canonical-envelope';
import { describeViolations } from '../contracts/mqtt-message-validator';
import {
  decodeFailure,
  DecodeFailure,
  DecodeInput,
  DecodeResult,
  ProfileDecoder,
} from '../decode-result';
import { parsePacket, ParsedPacket } from '../decode-stages';
import { buildEnvelope } from '../envelope-base';
import { instantViolations } from './contract/gateway-instants';
import { validateGatewayPayload } from './contract/gateway-validator';
import { gatewayContentHash } from './gateway-ids';
import { GatewayProfile, gatewayProfileOf } from './gateway-profile';
import { checkGatewaySemantics } from './gateway-semantics';
import { checkGatewayTimes, gatewayTimeRulesOf } from './gateway-time-rules';
import { GatewayTopicRoute, gatewayTypeOfTopic } from './gateway-topic';
import {
  GATEWAY_SCHEMA_VERSION,
  GatewayMessageTypeName,
} from './message-types/message-type';
import { GATEWAY_MESSAGE_TYPES } from './message-types/registry';

/**
 * Decoder of `payloadProfile.kind = 'gateway'` (contract 1.0, 06 §4.1). Stages in order, each a typed quarantine:
 * allowed topic / size / JSON object (`parsePacket`) → `schema_version` "1.0" (`UNSUPPORTED_VERSION`) → message
 * type of the topic (`TOPIC_SHAPE`) → payload `message_type` / `unit_code` agree with the topic (`TOPIC_SHAPE`) →
 * the type's closed schema, then every instant real (`SCHEMA_INVALID`) → `event_id` in the connection's namespace
 * (`IDENTITY_MISMATCH`) → the time rules (`FUTURE_TIMESTAMP` / `STALE_TIMESTAMP`, `checkGatewayTimes`) → the meaning
 * checks (`SCHEMA_INVALID`, `checkGatewaySemantics`) → one canonical envelope.
 * A decode never throws: a message the host cannot acknowledge would be redelivered for ever (a poison message), so
 * anything that still fails while the envelope is built is quarantined `SCHEMA_INVALID` too, and logged as an error
 * with its stack, so a defect does not pass for a source failure while the feed health stays green.
 */
export const gatewayDecoder: ProfileDecoder = {
  kind: 'gateway',
  decode(input: DecodeInput): DecodeResult {
    const packet = parsePacket(input);
    if ('ok' in packet) return packet;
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

/** The only error this decoder logs: a contract failure is the source's, a throw after the schema stage is ours. */
const logger = new Logger('GatewayDecoder');

function logBackstop(input: DecodeInput, reason: string, error: unknown): void {
  logger.error(
    `MQTT connection ${input.connection.connectionId}: ${input.topic}: ${reason} — quarantined SCHEMA_INVALID, but a schema-valid message must decode (a code defect or a broken stored profile)`,
    error instanceof Error ? error.stack : undefined,
  );
}

function decodeParsed(input: DecodeInput, packet: ParsedPacket): DecodeResult {
  const profile = gatewayProfileOf(input.connection.config.payloadProfile);
  const route = checkMessage(input.topic, packet, profile);
  if ('ok' in route) return route;
  const late = timeOrMeaningProblem(input, packet, route.type);
  if (late) return late;
  return { ok: true, envelope: envelopeOf(input, packet, route) };
}

/** The two stages after the prefix stage (P3 3.5): the time rules, then the meaning checks (06 §4.1). */
function timeOrMeaningProblem(
  input: DecodeInput,
  packet: ParsedPacket,
  type: GatewayMessageTypeName,
): DecodeFailure | null {
  const rules = gatewayTimeRulesOf(appConfig());
  const times = checkGatewayTimes(type, packet.json, input.receivedAt, rules);
  if (!times.ok) return decodeFailure(times.code, times.detail, packet.rawRef);
  const zone = input.connection.plantTimeZone;
  const meaning = checkGatewaySemantics(type, packet.json, zone);
  if (!meaning) return null;
  return decodeFailure('SCHEMA_INVALID', meaning.detail, packet.rawRef);
}

function checkMessage(
  topic: string,
  packet: ParsedPacket,
  profile: GatewayProfile,
): GatewayTopicRoute | DecodeFailure {
  const { json, rawRef } = packet;
  const version = versionProblem(json.schema_version);
  if (version) return decodeFailure('UNSUPPORTED_VERSION', version, rawRef);
  const route = gatewayTypeOfTopic(topic, profile.topicPrefix);
  if (typeof route === 'string') {
    return decodeFailure('TOPIC_SHAPE', route, rawRef);
  }
  const disagreement = topicDisagreement(json, route);
  if (disagreement) return decodeFailure('TOPIC_SHAPE', disagreement, rawRef);
  const schema = validateGatewayPayload(route.type, json);
  const violations =
    schema.length > 0 ? schema : instantViolations(route.type, json);
  if (violations.length > 0) {
    const detail = describeViolations(violations);
    return decodeFailure('SCHEMA_INVALID', detail, rawRef);
  }
  const identity = identityProblem(json.event_id, profile.eventIdPrefix);
  if (identity) return decodeFailure('IDENTITY_MISMATCH', identity, rawRef);
  return route;
}

function versionProblem(version: unknown): string | null {
  if (version === undefined) return 'schema_version is missing';
  return version === GATEWAY_SCHEMA_VERSION
    ? null
    : `schema_version ${JSON.stringify(version)} is not supported (${GATEWAY_SCHEMA_VERSION})`;
}

/**
 * The topic and the payload must agree on `message_type` and `unit_code` (06 §1.1). A missing or non-string field
 * is left to the schema stage, which names it.
 */
function topicDisagreement(
  json: Record<string, unknown>,
  route: GatewayTopicRoute,
): string | null {
  const { message_type: messageType, unit_code: unitCode } = json;
  if (typeof messageType === 'string' && messageType !== route.type) {
    return `message_type "${messageType}" differs from the topic's ${route.type}`;
  }
  if (
    route.unitCode !== null &&
    typeof unitCode === 'string' &&
    unitCode !== route.unitCode
  ) {
    return `unit_code "${unitCode}" differs from the topic's unit level "${route.unitCode}"`;
  }
  return null;
}

/** The event id must carry the connection's namespace (06 §2.2); status messages have none. */
function identityProblem(eventId: unknown, prefix: string): string | null {
  if (typeof eventId !== 'string' || eventId.startsWith(prefix)) return null;
  return `event_id ${eventId} does not start with the connection's prefix ${prefix}`;
}

function envelopeOf(
  input: DecodeInput,
  packet: ParsedPacket,
  route: GatewayTopicRoute,
): CanonicalEnvelope {
  const type = GATEWAY_MESSAGE_TYPES[route.type];
  const parts = type.envelopeParts(type.parse(packet.json), {
    topic: input.topic,
    receivedAt: input.receivedAt,
    contentHash: gatewayContentHash(packet.json),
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
