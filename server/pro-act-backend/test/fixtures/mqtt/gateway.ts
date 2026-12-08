import { readdirSync, readFileSync } from 'fs';
import { resolve } from 'path';
import {
  DecodeConnection,
  DecodeInput,
} from '../../../src/intake/adapters/mqtt/decode-result';
import { parseMqttConfig } from '../../../src/intake/adapters/mqtt/mqtt-config';

/**
 * Shared inputs of the MQTT gateway specs (P3, contract 1.0 = `docs/foundation/06_MQTT_PAYLOAD_CONTRACT.md`): the
 * eleven samples of 06 §3 under `1.0/`, the HDPE-TRAIN gateway profile and a packet as mqtt.js hands it over.
 */

/** F8 / 06 §2.1: HDPE-TRAIN gateway, Day 06:00–18:00 = 02:30Z–14:30Z, Night 14:30Z–02:30Z, HD5502 28 t/h. */
export const HDPE_GATEWAY_PROFILE = {
  kind: 'gateway',
  schemaVersion: '1.0',
  topicPrefix: 'proact/marun/hdpe',
  eventIdPrefix: 'MRN-HDPE-',
  monitoring: {
    plaUnits: ['Extruder1'],
    plaDueMinutes: 30,
    confirmDueMinutes: 120,
  },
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

/** Sample `n` (1–11) of 06 §3, read from `1.0/sample-NN-*.json` (a fresh copy on every call). */
export function contractSample(n: number): Record<string, unknown> {
  const prefix = `sample-${String(n).padStart(2, '0')}-`;
  const file = readdirSync(SAMPLE_DIR).find((name) => name.startsWith(prefix));
  if (!file) throw new Error(`contract sample ${n} is missing`);
  return JSON.parse(readFileSync(resolve(SAMPLE_DIR, file), 'utf8')) as Record<
    string,
    unknown
  >;
}

/** The sample republished at `at` (`published_at` is not content, 06 §4.3). */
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
      monitoring: {
        ...HDPE_GATEWAY_PROFILE.monitoring,
        plaUnits: [...HDPE_GATEWAY_PROFILE.monitoring.plaUnits],
      },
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

/** One packet as mqtt.js delivers it: an object payload is JSON-encoded; only status is retained (06 §1.2). */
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
