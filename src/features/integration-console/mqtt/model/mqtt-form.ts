import type { ConnectionView } from '@/api/v2/types/integrations';

/**
 * The MQTT transport part of a connection form (plan 1.8 WP3 step 5, P3 3.10): broker, credentials, TLS and the
 * session settings of the backend's `mqtt` block (`server/.../mqtt-config.ts`). The password travels once as
 * `secret` and is never read back. Contract 1.0 fixes the rest of the block (06 §1.2): QoS 1, a persistent session
 * (clean start off), messages of at most 64 KiB, and one topic filter `<topicPrefix>/#`.
 */
export const TLS_MODES = ['system', 'caPem', 'caRef', 'insecure'] as const;
export type TlsMode = (typeof TLS_MODES)[number];

/** Contract 1.0 transport (06 §1.2); the session must outlast an outage of a day (`MQTT_SESSION_EXPIRY_SECONDS`). */
export const GATEWAY_QOS = 1;
export const GATEWAY_MAX_MESSAGE_BYTES = 65_536;
export const MIN_SESSION_EXPIRY_SECONDS = 86_400;

export interface MqttTransportForm {
  // basics step
  displayName: string;
  brokerUrl: string;
  // connection step
  protocolVersion: '5' | '4';
  username: string;
  /** new password; empty = none (create) or keep the stored one (edit) */
  secret: string;
  clientId: string;
  tlsMode: TlsMode;
  caPem: string;
  caRef: string;
  servername: string;
  sessionExpirySeconds: string;
  keepaliveSeconds: string;
  connectTimeoutSeconds: string;
  reconnectMinSeconds: string;
  reconnectMaxSeconds: string;
}

/** The backend defaults (`MQTT_DEFAULTS`, design §3), as the form shows them. */
export function emptyTransportForm(): MqttTransportForm {
  return {
    displayName: '',
    brokerUrl: '',
    protocolVersion: '5',
    username: '',
    secret: '',
    clientId: '',
    tlsMode: 'system',
    caPem: '',
    caRef: '',
    servername: '',
    sessionExpirySeconds: String(MIN_SESSION_EXPIRY_SECONDS),
    keepaliveSeconds: '60',
    connectTimeoutSeconds: '30',
    reconnectMinSeconds: '1',
    reconnectMaxSeconds: '60',
  };
}

export const record = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
export const text = (value: unknown, fallback = ''): string => (typeof value === 'string' ? value : typeof value === 'number' ? String(value) : fallback);
const oneOf = <T extends string>(value: unknown, options: readonly T[], fallback: T): T =>
  (options as readonly string[]).includes(value as string) ? (value as T) : fallback;

/** The transport of a stored MQTT connection; the secret always starts empty. */
export function transportFormOf(connection: ConnectionView): MqttTransportForm {
  const base = emptyTransportForm();
  const mqtt = record(connection.endpointConfig.mqtt);
  const tls = record(mqtt.tls);
  const reconnect = record(mqtt.reconnect);
  return {
    ...base,
    displayName: connection.displayName,
    brokerUrl: text(mqtt.brokerUrl),
    protocolVersion: mqtt.protocolVersion === 4 ? '4' : '5',
    username: text(mqtt.username),
    clientId: text(mqtt.clientId),
    tlsMode: oneOf(tls.mode, TLS_MODES, 'system'),
    caPem: text(tls.caPem),
    caRef: text(tls.caRef),
    servername: text(tls.servername),
    sessionExpirySeconds: text(mqtt.sessionExpirySeconds, base.sessionExpirySeconds),
    keepaliveSeconds: text(mqtt.keepaliveSeconds, base.keepaliveSeconds),
    connectTimeoutSeconds: text(mqtt.connectTimeoutSeconds, base.connectTimeoutSeconds),
    reconnectMinSeconds: text(reconnect.minSeconds, base.reconnectMinSeconds),
    reconnectMaxSeconds: text(reconnect.maxSeconds, base.reconnectMaxSeconds),
  };
}

export const int = (value: string): number => Number(value.trim());

function tlsBlock(form: MqttTransportForm): Record<string, unknown> {
  const tls: Record<string, unknown> = { mode: form.tlsMode };
  if (form.tlsMode === 'caPem') tls.caPem = form.caPem;
  if (form.tlsMode === 'caRef') tls.caRef = form.caRef.trim();
  if (form.tlsMode !== 'system' && form.servername.trim()) tls.servername = form.servername.trim();
  return tls;
}

/** The `mqtt` block exactly as the adapter validates it (credentials never inside); never an availability topic. */
export function transportBlock(form: MqttTransportForm, topics: readonly string[]): Record<string, unknown> {
  const mqtt: Record<string, unknown> = {
    brokerUrl: form.brokerUrl.trim(),
    protocolVersion: form.protocolVersion === '4' ? 4 : 5,
    qos: GATEWAY_QOS,
    cleanStart: false,
    sessionExpirySeconds: int(form.sessionExpirySeconds),
    keepaliveSeconds: int(form.keepaliveSeconds),
    connectTimeoutSeconds: int(form.connectTimeoutSeconds),
    reconnect: { minSeconds: int(form.reconnectMinSeconds), maxSeconds: int(form.reconnectMaxSeconds) },
    tls: tlsBlock(form),
    topics: [...topics],
    maxMessageBytes: GATEWAY_MAX_MESSAGE_BYTES,
  };
  if (form.clientId.trim()) mqtt.clientId = form.clientId.trim();
  if (form.username.trim()) mqtt.username = form.username.trim();
  return mqtt;
}

/** JSON with sorted object keys: two configurations compare equal whatever their key order. */
export const canonicalJson = (value: unknown): string =>
  JSON.stringify(value, (_key, entry: unknown) =>
    typeof entry === 'object' && entry !== null && !Array.isArray(entry)
      ? Object.fromEntries(Object.entries(entry as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : entry,
  );
