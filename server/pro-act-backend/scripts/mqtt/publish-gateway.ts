/**
 * Publishes contract 1.0 gateway messages (docs/foundation/06_MQTT_PAYLOAD_CONTRACT.md) to a broker, for the gateway
 * e2e journeys (P3 3.11): the messages are a JSON file `[{ "topic": "...", "payload": { ... }, "retain": false }]`,
 * published in order at QoS 1, then the client disconnects.
 *
 *   npx ts-node -T scripts/mqtt/publish-gateway.ts <messages.json> --url mqtt://localhost:1885 --username proact-sim
 *
 * The broker password comes from the env `MQTT_SIM_PASSWORD` (never a flag, never logged).
 */
import { Logger } from '@nestjs/common';
import { readFileSync } from 'fs';
import * as mqtt from 'mqtt';

const logger = new Logger('MqttGatewayPublish');

interface GatewayMessage {
  topic: string;
  payload: Record<string, unknown>;
  retain?: boolean;
}

interface Args {
  file: string;
  url: string;
  username: string | null;
}

function argsOf(argv: readonly string[]): Args {
  const flag = (name: string) => {
    const index = argv.indexOf(`--${name}`);
    return index >= 0 ? (argv[index + 1] ?? null) : null;
  };
  const file = argv.find(
    (value, index) => index === 0 || !argv[index - 1].startsWith('--'),
  );
  if (!file || file.startsWith('--'))
    throw new Error(
      'usage: publish-gateway.ts <messages.json> --url <broker> [--username <user>]',
    );
  return {
    file,
    url: flag('url') ?? 'mqtt://localhost:1885',
    username: flag('username'),
  };
}

function messagesOf(file: string): GatewayMessage[] {
  const parsed: unknown = JSON.parse(readFileSync(file, 'utf8'));
  if (!Array.isArray(parsed))
    throw new Error(`${file}: expected an array of { topic, payload }`);
  return parsed.map((entry: unknown, index) => {
    const message = entry as Partial<GatewayMessage>;
    if (
      typeof message.topic !== 'string' ||
      typeof message.payload !== 'object' ||
      message.payload === null
    ) {
      throw new Error(`${file}[${index}]: needs a topic and a payload object`);
    }
    return {
      topic: message.topic,
      payload: message.payload,
      retain: message.retain === true,
    };
  });
}

async function main(): Promise<void> {
  const args = argsOf(process.argv.slice(2));
  const messages = messagesOf(args.file);
  const client = await mqtt.connectAsync(args.url, {
    protocolVersion: 5,
    clean: true,
    connectTimeout: 10_000,
    reconnectPeriod: 0,
    ...(args.username ? { username: args.username } : {}),
    ...(process.env.MQTT_SIM_PASSWORD
      ? { password: process.env.MQTT_SIM_PASSWORD }
      : {}),
  });
  try {
    for (const message of messages) {
      await client.publishAsync(
        message.topic,
        JSON.stringify(message.payload),
        { qos: 1, retain: message.retain },
      );
      logger.log(
        `published ${String(message.payload.message_type)} to ${message.topic}`,
      );
    }
  } finally {
    await client.endAsync();
  }
  logger.log(`gateway publish done: ${messages.length} messages`);
}

main().catch((error: unknown) => {
  logger.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
