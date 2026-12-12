import { readdirSync, readFileSync } from 'fs';
import { resolve } from 'path';
import {
  DecodeConnection,
  DecodeInput,
} from '../../../src/intake/adapters/mqtt/decode-result';
import { parseMqttConfig } from '../../../src/intake/adapters/mqtt/mqtt-config';

/**
 * Shared inputs of the MQTT gateway specs: the samples under `1.0/` (1–7 are the flat `pla` / `downtime` messages of
 * `docs/MQTT_PAYLOADS_FOR_OT.md` on the 3–4 Nov HDPE-TRAIN days, 8–9 the contract 1.0 `measurement` samples of 06
 * §3.3, 10–11 the retired `status` samples), the exact examples of the OT document under `ot/`, the HDPE-TRAIN
 * gateway profile and a packet as mqtt.js hands it over.
 */

/** F8 / 06 §2.1: HDPE-TRAIN gateway, Day 06:00–18:00 = 02:30Z–14:30Z, Night 14:30Z–02:30Z, HD5502 28 t/h. */
export const HDPE_GATEWAY_PROFILE = {
  kind: 'gateway',
  topicPrefix: 'proact/marun/hdpe',
} as const;

export const TOPIC = {
  pla: 'proact/marun/hdpe/pla',
  downtime: 'proact/marun/hdpe/downtime',
  status: 'proact/marun/hdpe/status',
  measurement: (unit: string) => `proact/marun/hdpe/measurement/${unit}`,
};

export const HDPE_PLANNED_PER_SHIFT_T = 336;
export const HDPE_PLANNED_PER_DAY_T = 672;

export const GATEWAY_TENANT_ID = '6f0c2a7e-3b1d-4e5f-8a9b-0c1d2e3f4a5b';
export const GATEWAY_CONNECTION_ID = '7a1b2c3d-4e5f-4a6b-9c7d-8e9f0a1b2c3d';

const SAMPLE_DIR = resolve(__dirname, '1.0');

/** Sample `n` (1–11), read from `1.0/sample-NN-*.json` (a fresh copy on every call). */
export function contractSample(n: number): Record<string, unknown> {
  const prefix = `sample-${String(n).padStart(2, '0')}-`;
  const file = readdirSync(SAMPLE_DIR).find((name) => name.startsWith(prefix));
  if (!file) throw new Error(`contract sample ${n} is missing`);
  return JSON.parse(readFileSync(resolve(SAMPLE_DIR, file), 'utf8')) as Record<
    string,
    unknown
  >;
}

/** The exact examples of `docs/MQTT_PAYLOADS_FOR_OT.md` (a fresh copy on every call). */
export const OT_EXAMPLES = [
  'downtime-open',
  'downtime-closed',
  'pla-day-shift',
] as const;

export function otExample(
  name: (typeof OT_EXAMPLES)[number],
): Record<string, unknown> {
  return JSON.parse(
    readFileSync(resolve(__dirname, 'ot', `${name}.json`), 'utf8'),
  ) as Record<string, unknown>;
}

/** The measurement sample republished at `at` (`published_at` is not content, 06 §4.3). */
export function withPublishedAt(
  sample: Record<string, unknown>,
  at: Date,
): Record<string, unknown> {
  return { ...sample, published_at: at.toISOString() };
}

/**
 * The reference MQTT endpoint configuration (design §3): the full transport block on the HDPE-TRAIN gateway profile.
 * `overrides` are merged into each block; a fresh copy on every call. It replaces the contract-v1 example (P8 8.1c).
 */
export function exampleMqttConfig(
  overrides: {
    mqtt?: Record<string, unknown>;
    payloadProfile?: Record<string, unknown>;
  } = {},
): Record<string, unknown> {
  return {
    mqtt: {
      brokerUrl: 'mqtts://broker.plant.local:8883',
      protocolVersion: 5,
      clientId: '',
      username: 'proact-ingest',
      qos: 1,
      cleanStart: false,
      keepaliveSeconds: 60,
      connectTimeoutSeconds: 30,
      reconnect: { minSeconds: 1, maxSeconds: 60 },
      tls: { mode: 'system' },
      topics: ['proact/marun/hdpe/#'],
      maxMessageBytes: 65_536,
      ...overrides.mqtt,
    },
    payloadProfile: {
      ...HDPE_GATEWAY_PROFILE,
      ...overrides.payloadProfile,
    },
  };
}

/** The decode binding of the HDPE-TRAIN gateway connection; `overrides` replace single fields. */
export function gatewayConnection(
  overrides: Partial<DecodeConnection> = {},
): DecodeConnection {
  return {
    tenantId: GATEWAY_TENANT_ID,
    connectionId: GATEWAY_CONNECTION_ID,
    configVersion: 1,
    plantTimeZone: 'Asia/Tehran',
    config: parseMqttConfig({
      mqtt: {
        brokerUrl: 'mqtts://broker.test:8883',
        topics: ['proact/marun/hdpe/#'],
      },
      payloadProfile: HDPE_GATEWAY_PROFILE,
    }),
    ...overrides,
  };
}

/** One packet as mqtt.js delivers it: an object payload is JSON-encoded; `/status` (no longer read) arrives retained. */
export function gatewayPacket(
  topic: string,
  payload: unknown,
  receivedAt: string,
  connection?: Partial<DecodeConnection>,
): DecodeInput {
  return {
    topic,
    payload: Buffer.isBuffer(payload)
      ? payload
      : Buffer.from(JSON.stringify(payload), 'utf8'),
    retained: topic.endsWith('/status'),
    qos: 1,
    dup: false,
    packetId: 7,
    receivedAt: new Date(receivedAt),
    connection: gatewayConnection(connection),
  };
}
