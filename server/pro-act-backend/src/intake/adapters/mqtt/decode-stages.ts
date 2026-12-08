import { createHash } from 'crypto';
import { payloadHash } from '../../envelope/envelope-validator';
import {
  decodeFailure,
  DecodeFailure,
  DecodeInput,
  DecodeRawRef,
} from './decode-result';
import { topicMatchesFilter } from './topic-filter';

/** A packet that passed the transport stages: allowed topic, size limit, a JSON object. */
export interface ParsedPacket {
  json: Record<string, unknown>;
  hash: string;
  rawRef: DecodeRawRef;
}

/**
 * The transport stages every gateway packet passes first (design §4.2 stages 1–3, in this order): topic allowlist,
 * size, JSON object. Each failure is typed; the host quarantines it and still acknowledges the packet.
 */
export function parsePacket(input: DecodeInput): ParsedPacket | DecodeFailure {
  const { config } = input.connection;
  const rawRef = rawRefOf(input);
  if (!isAllowed(input.topic, config.mqtt.topics)) {
    return decodeFailure(
      'TOPIC_NOT_ALLOWED',
      `topic ${input.topic} matches no configured topic filter`,
      rawRef,
    );
  }
  if (input.payload.length > config.mqtt.maxMessageBytes) {
    return decodeFailure(
      'TOO_LARGE',
      `payload is ${input.payload.length} bytes (limit ${config.mqtt.maxMessageBytes})`,
      rawRef,
    );
  }
  const json = parseObject(input.payload);
  if (typeof json === 'string') return decodeFailure('NOT_JSON', json, rawRef);
  rawRef.json = json;
  return { json, hash: payloadHash(json), rawRef };
}

function rawRefOf(input: DecodeInput): DecodeRawRef {
  return {
    topic: input.topic,
    bytes: input.payload.length,
    payloadHash: `sha256:${createHash('sha256').update(input.payload).digest('hex')}`,
  };
}

/** Defence in depth: the broker ACL is not trusted alone (design stage 2). */
function isAllowed(topic: string, filters: readonly string[]): boolean {
  return filters.some((filter) => topicMatchesFilter(topic, filter));
}

/** The parsed JSON object, or the problem (not UTF-8 JSON, or not an object). */
function parseObject(payload: Buffer): Record<string, unknown> | string {
  let parsed: unknown;
  try {
    parsed = JSON.parse(payload.toString('utf8'));
  } catch (error: unknown) {
    return `payload is not JSON: ${error instanceof Error ? error.message : 'parse error'}`;
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return `payload must be a JSON object, got ${Array.isArray(parsed) ? 'array' : typeof parsed}`;
  }
  return parsed as Record<string, unknown>;
}
