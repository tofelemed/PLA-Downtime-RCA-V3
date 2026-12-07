/**
 * P4 4.11a: plays the PI-to-MQTT gateway for the test weeks (Pro-Act only subscribes; the data engineering team owns
 * the real feed). QoS 1, not retained, paced. The broker comes from MARUN_TRAIN_MQTT_URL / _USER / _PASSWORD, the same
 * env the configuration seeder gives the connection; the password is never logged. `assertThrowawayTargets` runs first.
 */
import { setTimeout as sleep } from 'timers/promises';
import * as mqtt from 'mqtt';
import { GATEWAY } from '../train-catalog-setup';

export interface GatewayMessage {
  topic: string;
  payload: Record<string, unknown>;
}

export const TOPICS = {
  pla: `${GATEWAY.topicPrefix}/pla`,
  downtime: `${GATEWAY.topicPrefix}/downtime`,
  measurement: (unitCode: string) =>
    `${GATEWAY.topicPrefix}/measurement/${unitCode}`,
} as const;

export interface PublisherSettings {
  url: string;
  username: string | null;
  password: string | null;
  /** messages per second */
  rate: number;
}

const CONNECT_TIMEOUT_MS = 15_000;

/** MARUN_TRAIN_MQTT_URL (required; checked by the targets guard) and its optional credentials. */
export function publisherSettings(rate: number): PublisherSettings {
  const env = process.env;
  if (!env.MARUN_TRAIN_MQTT_URL)
    throw new Error('MARUN_TRAIN_MQTT_URL is required');
  return {
    url: env.MARUN_TRAIN_MQTT_URL,
    username: env.MARUN_TRAIN_MQTT_USER ?? null,
    password: env.MARUN_TRAIN_MQTT_PASSWORD ?? null,
    rate,
  };
}

/** Publishes every message in order; resolves after the broker acknowledged the last one. */
export async function publishAll(
  settings: PublisherSettings,
  messages: readonly GatewayMessage[],
): Promise<number> {
  const options: mqtt.IClientOptions = {
    protocolVersion: 5,
    clean: true,
    connectTimeout: CONNECT_TIMEOUT_MS,
    reconnectPeriod: 0,
  };
  if (settings.username) options.username = settings.username;
  if (settings.password) options.password = settings.password;
  const client = await mqtt.connectAsync(settings.url, options);
  const pause = Math.ceil(1000 / settings.rate);
  try {
    for (const message of messages) {
      await client.publishAsync(
        message.topic,
        JSON.stringify(message.payload),
        { qos: 1, retain: false },
      );
      await sleep(pause);
    }
  } finally {
    await client.endAsync();
  }
  return messages.length;
}
