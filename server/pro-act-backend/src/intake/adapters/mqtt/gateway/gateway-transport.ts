import { appConfig } from '../../../../config/app-config';
import { TOPIC_PREFIX_PATTERN } from './gateway-profile';

/**
 * Transport rules of a gateway connection: subscribe the exact topics `<prefix>/pla`, `<prefix>/downtime` and
 * `<prefix>/measurement/+` at QoS 1 on a persistent session (clean start false), payloads of at most 64 KiB. The
 * topics always come from the prefix, whatever the stored `mqtt.topics` holds (`<prefix>/#` in older connections);
 * QoS, session and size are defaults under the stored `mqtt` block, where what the connection states wins.
 * `mqtt-config.ts` reads every transport block through `transportBlockOf` and adds `gatewayTransportProblems`.
 */
export const GATEWAY_MAX_MESSAGE_BYTES = 65_536;

export interface GatewayTransportDefaults {
  topics: string[];
  qos: 1;
  cleanStart: false;
  maxMessageBytes: typeof GATEWAY_MAX_MESSAGE_BYTES;
}

/** The topic filters a gateway connection subscribes, from its prefix (`measurement` until it is removed). */
export function gatewayTopicsOf(topicPrefix: string): string[] {
  return [
    `${topicPrefix}/pla`,
    `${topicPrefix}/downtime`,
    `${topicPrefix}/measurement/+`,
  ];
}

export function gatewayTransportDefaults(
  topicPrefix: string,
): GatewayTransportDefaults {
  return {
    topics: gatewayTopicsOf(topicPrefix),
    qos: 1,
    cleanStart: false,
    maxMessageBytes: GATEWAY_MAX_MESSAGE_BYTES,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * The `mqtt` block of an endpoint configuration as it applies: for a gateway profile with a valid topic prefix,
 * the stored block over the gateway defaults with the topics of the prefix (`gatewayTopicsOf`, never the stored
 * ones); anything else unchanged (invalid input is reported by validation).
 */
export function transportBlockOf(
  config: Readonly<Record<string, unknown>>,
): unknown {
  const { mqtt, payloadProfile } = config;
  if (!isRecord(mqtt) || !isRecord(payloadProfile)) return mqtt;
  const prefix = payloadProfile.topicPrefix;
  if (
    payloadProfile.kind !== 'gateway' ||
    typeof prefix !== 'string' ||
    !TOPIC_PREFIX_PATTERN.test(prefix)
  ) {
    return mqtt;
  }
  return {
    ...gatewayTransportDefaults(prefix),
    ...mqtt,
    topics: gatewayTopicsOf(prefix),
  };
}

function isGatewayConfig(config: Readonly<Record<string, unknown>>): boolean {
  const { payloadProfile } = config;
  return isRecord(payloadProfile) && payloadProfile.kind === 'gateway';
}

/**
 * The transport rules only a gateway connection has (P3 3.8a, 06 §1.2 and §4.6): the broker session must hold
 * messages at least `MQTT_SESSION_EXPIRY_SECONDS` (the outage budget; the parsed value defaults to it), and there
 * is no `availabilityTopic` (a gateway connection publishes no availability topic Traverse Forge reads).
 */
export function gatewayTransportProblems(
  config: Readonly<Record<string, unknown>>,
): string[] {
  const { mqtt } = config;
  if (!isGatewayConfig(config) || !isRecord(mqtt)) return [];
  const problems: string[] = [];
  const minimum = appConfig().MQTT_SESSION_EXPIRY_SECONDS;
  const expiry = mqtt.sessionExpirySeconds;
  if (typeof expiry === 'number' && expiry < minimum) {
    problems.push(
      `mqtt.sessionExpirySeconds: must be at least ${minimum} (MQTT_SESSION_EXPIRY_SECONDS) for a gateway connection`,
    );
  }
  if (mqtt.availabilityTopic !== undefined) {
    problems.push(
      'mqtt.availabilityTopic: not allowed for a gateway connection',
    );
  }
  return problems;
}
