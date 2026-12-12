import type { ConnectionCreateBody, ConnectionUpdateBody } from '@/api/v2/queries/integration-connections';
import type { ConnectionView } from '@/api/v2/types/integrations';
import { canonicalJson, emptyTransportForm, record, text, transportBlock, transportFormOf, type MqttTransportForm } from './mqtt-form';

/**
 * The MQTT connection form (owner decision 12 Dec 2026): name, broker, user, password and topic prefix
 * (`proact/<site>/<plant>`), with TLS and the session timings under Advanced. It produces the backend's gateway
 * `payloadProfile` (`server/.../gateway/gateway-profile.ts`) and subscribes the two topics `<prefix>/pla` and
 * `<prefix>/downtime`. No `monitoring` block is sent (the feed alerts are gone).
 */
export const GATEWAY_SCHEMA_VERSION = '1.0';

/** The two topics a connection reads under its prefix. */
export const GATEWAY_TOPICS = ['pla', 'downtime'] as const;

export interface GatewayConnectionForm extends MqttTransportForm {
  /** `proact/<site>/<plant>`, e.g. `proact/marun/hdpe` */
  topicPrefix: string;
  /**
   * not on the form: a stored connection keeps its value; a new one sends a value derived from the topic prefix while
   * the backend still requires it (`gateway-profile.ts`)
   */
  eventIdPrefix: string;
}

export type GatewayFormField = keyof GatewayConnectionForm;
export type GatewayFormErrors = Partial<Record<GatewayFormField, string>>;

export function emptyGatewayForm(): GatewayConnectionForm {
  return { ...emptyTransportForm(), topicPrefix: '', eventIdPrefix: '' };
}

/** True when the stored connection already reads contract 1.0 (a legacy kind is parked since P3 3.2). */
export function isGatewayConnection(connection: ConnectionView): boolean {
  return record(connection.endpointConfig.payloadProfile).kind === 'gateway';
}

/** The form of a stored connection; a legacy-kind connection keeps its transport and opens the gateway part empty. */
export function gatewayFormFromConnection(connection: ConnectionView): GatewayConnectionForm {
  const base = emptyGatewayForm();
  const transport = transportFormOf(connection);
  if (!isGatewayConnection(connection)) return { ...base, ...transport };
  const profile = record(connection.endpointConfig.payloadProfile);
  return { ...base, ...transport, topicPrefix: text(profile.topicPrefix), eventIdPrefix: text(profile.eventIdPrefix) };
}

/** `proact/marun/hdpe` → `MARUN-HDPE-`: the event id prefix a new connection sends while the backend asks for one. */
export function derivedEventIdPrefix(topicPrefix: string): string {
  const words = topicPrefix.split('/').slice(1).join('-').toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean);
  return words.length > 0 ? `${words.join('-')}-` : '';
}

/** The two subscribed topics of a prefix: `<prefix>/pla` and `<prefix>/downtime`. */
export function gatewayTopicsOf(topicPrefix: string): string[] {
  return GATEWAY_TOPICS.map((topic) => `${topicPrefix}/${topic}`);
}

/** `endpoint_config` exactly as the gateway adapter validates it. */
export function gatewayEndpointConfig(form: GatewayConnectionForm): Record<string, unknown> {
  const topicPrefix = form.topicPrefix.trim();
  return {
    mqtt: transportBlock(form, gatewayTopicsOf(topicPrefix)),
    payloadProfile: {
      kind: 'gateway',
      schemaVersion: GATEWAY_SCHEMA_VERSION,
      topicPrefix,
      eventIdPrefix: form.eventIdPrefix.trim() || derivedEventIdPrefix(topicPrefix),
    },
  };
}

export function gatewayCreateBody(form: GatewayConnectionForm): ConnectionCreateBody {
  return {
    sourceType: 'mqtt',
    displayName: form.displayName.trim(),
    endpointConfig: gatewayEndpointConfig(form),
    isActive: true,
    ...(form.secret ? { secret: form.secret } : {}),
  };
}

/** Only what changed; null when nothing did. A typed secret replaces the stored one. */
export function gatewayUpdateBody(form: GatewayConnectionForm, connection: ConnectionView): ConnectionUpdateBody | null {
  const body: ConnectionUpdateBody = {};
  const config = gatewayEndpointConfig(form);
  if (form.displayName.trim() !== connection.displayName) body.displayName = form.displayName.trim();
  if (canonicalJson(config) !== canonicalJson(connection.endpointConfig)) body.endpointConfig = config;
  if (form.secret) body.secret = form.secret;
  return Object.keys(body).length > 0 ? body : null;
}
