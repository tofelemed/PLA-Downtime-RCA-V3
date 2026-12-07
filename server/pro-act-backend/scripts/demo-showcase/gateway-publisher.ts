/** Publishes contract 1.0 messages of the demo gateway feed to the broker, in order, at QoS 1. */
import * as mqtt from 'mqtt';
import {
  DEFAULT_PUBLISHER_BROKER_URL,
  GatewayMessage,
} from '../demo-mqtt/demo-gateway-plan';

/** The broker as seen from this script: DEMO_MQTT_BROKER_URL, else the Compose broker's anonymous host port. */
export function publisherBrokerUrl(): string {
  return process.env.DEMO_MQTT_BROKER_URL ?? DEFAULT_PUBLISHER_BROKER_URL;
}

export async function publishGatewayMessages(
  messages: readonly GatewayMessage[],
): Promise<void> {
  const client = await mqtt.connectAsync(publisherBrokerUrl(), {
    connectTimeout: 10_000,
  });
  try {
    for (const message of messages) {
      const body =
        typeof message.payload === 'string'
          ? message.payload
          : JSON.stringify(message.payload);
      await client.publishAsync(message.topic, body, { qos: 1 });
    }
  } finally {
    await client.endAsync();
  }
}
