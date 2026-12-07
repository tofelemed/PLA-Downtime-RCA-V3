/**
 * The demo plants' MQTT feed under contract 1.0 (docs/foundation/06_MQTT_PAYLOAD_CONTRACT.md): one gateway-profile
 * connection per tenant, its topic and event-id namespace, and the contract messages the demo seeders publish
 * (measurement batches, a gateway heartbeat, one closed stop). Legacy intake (attribute mappings, interval-event and
 * measurement JSON profiles) is off since P3, so the demo feed speaks the gateway contract only. Pure: no I/O.
 */
import { ConnectionBody } from './demo-mqtt-plan';

export const GATEWAY_CONNECTION_NAME = 'Demo: MQTT gateway (contract 1.0)';

/** Where the API (in Compose) reaches the bundled broker's anonymous listener; `--broker-url` overrides it. */
export const DEFAULT_SUBSCRIBER_BROKER_URL = 'mqtt://mqtt:1883';

/** Where a publisher on the host reaches the same listener (the Compose port mapping). */
export const DEFAULT_PUBLISHER_BROKER_URL = 'mqtt://localhost:1884';

const SCHEMA_VERSION = '1.0';
const EVENT_ID_PATTERN = /^[A-Z0-9]+(-[A-Z0-9]+){4,7}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_BATCH = 500;
/** Samples per published batch: well under the gateway transport's 64 KiB message limit (about 130 bytes a sample). */
const BATCH_SIZE = 200;

export interface GatewayNamespace {
  /** `proact/demo/t<8 hex>`: the connection subscribes to `<topicPrefix>/#` */
  topicPrefix: string;
  /** `DEMO-T<8 HEX>-`: every event id of the feed starts with it */
  eventIdPrefix: string;
}

export interface GatewayMessage {
  topic: string;
  payload: Record<string, unknown> | string;
}

export interface GatewaySample {
  point: string;
  value: number | string | null;
  uom: string | null;
  /** epoch ms */
  at: number;
}

/** One namespace per tenant, so two demo plants on one broker never read each other's feed. */
export function gatewayNamespaceOf(tenantId: string): GatewayNamespace {
  if (!UUID.test(tenantId))
    throw new Error(`tenant ${tenantId}: expected a UUID`);
  const key = tenantId.slice(0, 8).toLowerCase();
  return {
    topicPrefix: `proact/demo/t${key}`,
    eventIdPrefix: `DEMO-T${key.toUpperCase()}-`,
  };
}

/** The connection body the console's gateway wizard produces (`gateway-form.ts`), anonymous transport. */
export function gatewayConnectionBody(
  brokerUrl: string,
  namespace: GatewayNamespace,
): ConnectionBody {
  return {
    sourceType: 'mqtt',
    displayName: GATEWAY_CONNECTION_NAME,
    endpointConfig: {
      mqtt: {
        brokerUrl,
        protocolVersion: 5,
        qos: 1,
        cleanStart: false,
        keepaliveSeconds: 60,
        connectTimeoutSeconds: 30,
        reconnect: { minSeconds: 1, maxSeconds: 60 },
        tls: { mode: 'system' },
        topics: [`${namespace.topicPrefix}/#`],
        maxMessageBytes: 65_536,
      },
      payloadProfile: {
        kind: 'gateway',
        schemaVersion: SCHEMA_VERSION,
        topicPrefix: namespace.topicPrefix,
        eventIdPrefix: namespace.eventIdPrefix,
        monitoring: { plaUnits: [], plaDueMinutes: 30, confirmDueMinutes: 120 },
      },
    },
  };
}

/** `<prefix><UNIT>-<TYPE>-<key…>` in upper case, checked against the contract's event-id pattern (06 §2.2). */
export function gatewayEventId(
  namespace: GatewayNamespace,
  unitCode: string,
  type: 'MEAS' | 'DT',
  key: string,
): string {
  const level = (text: string) =>
    text
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  const id = `${namespace.eventIdPrefix}${level(unitCode).replace(/-/g, '')}-${type}-${level(key)}`;
  if (!EVENT_ID_PATTERN.test(id) || id.length > 96)
    throw new Error(`event id ${id} does not match contract 1.0`);
  return id;
}

/** `20261207T0230Z` of an instant: the batch or stop key of its event id. */
export function stampOf(at: number): string {
  return `${new Date(at).toISOString().slice(0, 16).replace(/[-:]/g, '')}Z`;
}

/** One `measurement` batch (06 §3.3) of one unit's samples, at most 500, in timestamp order. */
export function measurementBatch(
  namespace: GatewayNamespace,
  unitCode: string,
  samples: readonly GatewaySample[],
  publishedAt: number,
): GatewayMessage {
  if (samples.length === 0 || samples.length > MAX_BATCH)
    throw new Error(
      `a measurement batch holds 1–${MAX_BATCH} samples, not ${samples.length}`,
    );
  const ordered = [...samples].sort((a, b) => a.at - b.at);
  return {
    topic: `${namespace.topicPrefix}/measurement/${unitCode}`,
    payload: {
      schema_version: SCHEMA_VERSION,
      message_type: 'measurement',
      event_id: gatewayEventId(
        namespace,
        unitCode,
        'MEAS',
        `${stampOf(ordered[0].at)}-${ordered.length}`,
      ),
      event_revision: 1,
      published_at: new Date(publishedAt).toISOString(),
      unit_code: unitCode,
      samples: ordered.map((sample) => ({
        point: sample.point,
        value: sample.value,
        uom: sample.uom,
        timestamp: new Date(sample.at).toISOString(),
        quality: { good: true },
      })),
    },
  };
}

/** Samples split into batches of at most 200 (under the 64 KiB transport limit), each a `measurement` message. */
export function measurementBatches(
  namespace: GatewayNamespace,
  unitCode: string,
  samples: readonly GatewaySample[],
  publishedAt: number,
): GatewayMessage[] {
  const ordered = [...samples].sort((a, b) => a.at - b.at);
  const batches: GatewayMessage[] = [];
  for (let start = 0; start < ordered.length; start += BATCH_SIZE) {
    batches.push(
      measurementBatch(
        namespace,
        unitCode,
        ordered.slice(start, start + BATCH_SIZE),
        publishedAt,
      ),
    );
  }
  return batches;
}

/** The retained `gateway_status` heartbeat (06 §3.4) of the demo gateway. */
export function gatewayHeartbeat(
  namespace: GatewayNamespace,
  bootId: string,
  publishedAt: number,
): GatewayMessage {
  return {
    topic: `${namespace.topicPrefix}/status`,
    payload: {
      schema_version: SCHEMA_VERSION,
      message_type: 'gateway_status',
      gateway_id: 'demo-gateway',
      boot_id: bootId,
      state: 'ONLINE',
      published_at: new Date(publishedAt).toISOString(),
      heartbeat_interval_s: 60,
      pi_connected: true,
      buffered_messages: 0,
    },
  };
}

export interface DemoStop {
  unitCode: string;
  /** the operational day that contains the start, `YYYY-MM-DD` */
  productionDate: string;
  start: number;
  end: number;
  reasonCode: string;
  description: string;
}

/** A closed `downtime_stop` (06 §3.2), revision 2: opened, then closed with its reason. */
export function closedStop(
  namespace: GatewayNamespace,
  stop: DemoStop,
  publishedAt: number,
): GatewayMessage {
  return {
    topic: `${namespace.topicPrefix}/downtime`,
    payload: {
      schema_version: SCHEMA_VERSION,
      message_type: 'downtime_stop',
      event_id: gatewayEventId(
        namespace,
        stop.unitCode,
        'DT',
        stampOf(stop.start),
      ),
      event_revision: 2,
      published_at: new Date(publishedAt).toISOString(),
      unit_code: stop.unitCode,
      production_date: stop.productionDate,
      status: 'CLOSED',
      start_time: new Date(stop.start).toISOString(),
      end_time: new Date(stop.end).toISOString(),
      reason_code: stop.reasonCode,
      schedule_class: 'unplanned',
      impact: 'full_stop',
      description: stop.description,
    },
  };
}

/** A truncated message on the stop topic: the connection quarantines it as `not_json` (the Quarantine tab's example). */
export function poisonMessage(namespace: GatewayNamespace): GatewayMessage {
  return {
    topic: `${namespace.topicPrefix}/downtime`,
    payload:
      '{"schema_version":"1.0","message_type":"downtime_stop", <truncated by gateway',
  };
}
