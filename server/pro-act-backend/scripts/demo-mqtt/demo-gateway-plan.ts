/**
 * The demo plants' MQTT feed: one gateway-profile connection per tenant, its topic and event-id namespace, and the
 * messages the demo seeders publish — one closed stop in the flat OT format (docs/MQTT_PAYLOADS_FOR_OT.md) and one
 * malformed message. No measurement batches since that topic was removed (12 Dec 2026). Pure: no I/O.
 */
import { ConnectionBody } from './demo-mqtt-plan';

export const GATEWAY_CONNECTION_NAME = 'Demo: MQTT gateway';

/** Where the API (in Compose) reaches the bundled broker's anonymous listener; `--broker-url` overrides it. */
export const DEFAULT_SUBSCRIBER_BROKER_URL = 'mqtt://mqtt:1883';

/** Where a publisher on the host reaches the same listener (the Compose port mapping). */
export const DEFAULT_PUBLISHER_BROKER_URL = 'mqtt://localhost:1884';

const EVENT_ID_PATTERN = /^[A-Z0-9]+(-[A-Z0-9]+){4,7}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface GatewayNamespace {
  /** `proact/demo/t<8 hex>`: the connection subscribes to `<topicPrefix>/pla` and `/downtime` */
  topicPrefix: string;
  /** `DEMO-T<8 HEX>-`: every event id of the feed starts with it (unique per plant; not checked by the intake) */
  eventIdPrefix: string;
}

export interface GatewayMessage {
  topic: string;
  payload: Record<string, unknown> | string;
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
      payloadProfile: { kind: 'gateway', topicPrefix: namespace.topicPrefix },
    },
  };
}

/** `<prefix><UNIT>-<TYPE>-<key…>` in upper case, checked against the contract's event-id pattern (06 §2.2). */
export function gatewayEventId(
  namespace: GatewayNamespace,
  unitCode: string,
  type: 'DT',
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

/** `20261207T0230Z` of an instant: the stop key of its event id. */
export function stampOf(at: number): string {
  return `${new Date(at).toISOString().slice(0, 16).replace(/[-:]/g, '')}Z`;
}

export interface DemoStop {
  unitCode: string;
  start: number;
  end: number;
  reasonCode: string;
  description: string;
}

/** A closed stop (docs/MQTT_PAYLOADS_FOR_OT.md §1), revision 2: opened, then closed with its reason. */
export function closedStop(
  namespace: GatewayNamespace,
  stop: DemoStop,
): GatewayMessage {
  return {
    topic: `${namespace.topicPrefix}/downtime`,
    payload: {
      event_id: gatewayEventId(
        namespace,
        stop.unitCode,
        'DT',
        stampOf(stop.start),
      ),
      event_revision: 2,
      status: 'CLOSED',
      unit_code: stop.unitCode,
      start_time: new Date(stop.start).toISOString(),
      end_time: new Date(stop.end).toISOString(),
      reason_code: stop.reasonCode,
      description: stop.description,
    },
  };
}

/** A truncated message on the stop topic: the connection quarantines it as `not_json` (the Quarantine tab's example). */
export function poisonMessage(namespace: GatewayNamespace): GatewayMessage {
  return {
    topic: `${namespace.topicPrefix}/downtime`,
    payload: '{"event_id":"DEMO-STOP","event_revision": <truncated by gateway',
  };
}
