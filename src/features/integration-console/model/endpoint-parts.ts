import type { ConnectionView } from '@/api/v2/types/integrations';
import { plural } from '@/features/ux-kit/format/plural';
import { sourceTypeText } from './source-types';

const text = (value: unknown): string | null => (typeof value === 'string' && value !== '' ? value : null);
const record = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {};

const mqttOf = (connection: ConnectionView) => record(connection.endpointConfig.mqtt);
const profileOf = (connection: ConnectionView) => record(connection.endpointConfig.payloadProfile);

const TLS_WORDS: Readonly<Record<string, string>> = {
  system: 'System trust store',
  caPem: 'CA certificate (PEM)',
  caRef: 'CA certificate by reference',
  insecure: 'Verification disabled',
};

/**
 * Where a stored connection points, one value each (owner 14 Dec 2026: one value per cell / row). Never a credential:
 * the password is only "Stored" or "Not stored". A stored row of another source (a PI Web API row is history) is not read.
 */
export interface EndpointParts {
  broker: string | null;
  protocol: string | null;
  user: string | null;
  /** the topic prefix, or the count of topic filters of a stored profile of a removed kind */
  topics: string | null;
  clientId: string | null;
  tls: string | null;
}

/** What the connection subscribes: the gateway prefix, else (a profile of a removed kind) a count of filters. */
function topicsText(connection: ConnectionView): string {
  const profile = profileOf(connection);
  if (profile.kind === 'gateway') return text(profile.topicPrefix) ?? 'No topic prefix';
  const topics = mqttOf(connection).topics;
  return plural(Array.isArray(topics) ? topics.length : 0, 'topic filter', 'topic filters');
}

export function endpointPartsOf(connection: ConnectionView): EndpointParts {
  if (connection.sourceType !== 'mqtt') return { broker: null, protocol: null, user: null, topics: null, clientId: null, tls: null };
  const mqtt = mqttOf(connection);
  const mode = text(record(mqtt.tls).mode) ?? 'system';
  const broker = text(mqtt.brokerUrl);
  const secure = broker !== null && /^mqtts:\/\//i.test(broker);
  return {
    broker,
    protocol: mqtt.protocolVersion === 4 ? 'MQTT 3.1.1' : 'MQTT 5',
    user: text(mqtt.username),
    topics: topicsText(connection),
    clientId: text(mqtt.clientId),
    tls: secure ? (TLS_WORDS[mode] ?? mode) : 'None (mqtt://)',
  };
}

/** The type: the protocol of an MQTT connection ("MQTT 5"); a stored PI Web API row reads that it is no longer supported. */
export function typeTextOf(connection: ConnectionView): string {
  return endpointPartsOf(connection).protocol ?? sourceTypeText(connection.sourceType);
}
