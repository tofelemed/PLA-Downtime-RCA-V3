import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, type Page } from '@playwright/test';
import { call } from '../../test-utils/downtime-world';

/**
 * The gateway side of the MQTT journeys (P3 3.11, contract 1.0 = docs/foundation/06_MQTT_PAYLOAD_CONTRACT.md): the
 * three-step gateway wizard of the console (gateway → basics → connection), contract messages built for a journey's
 * own topic prefix and event-id namespace, a publisher (`scripts/mqtt/publish-gateway.ts`, as the simulated
 * gateway user of the Compose broker) and the connection's gateway health read.
 */
const BACKEND = join(process.cwd(), 'server', 'pro-act-backend');

export interface GatewayWizardInput {
  name: string;
  /** `proact/<site>/<plant>`, lower case; subscribed as `<prefix>/#` */
  topicPrefix: string;
  /** upper case, ends with `-` */
  eventIdPrefix: string;
  brokerUrl: string;
  username: string;
  password: string;
}

/** A journey's own gateway namespace: `proact/p-int/<suffix>` and `PINT-<SUFFIX>-` (never another lab feed's). */
export function gatewayNamespace(label: string, suffix: string): { topicPrefix: string; eventIdPrefix: string } {
  const plant = `${label}-${suffix}`.toLowerCase().replace(/[^a-z0-9_-]/g, '-');
  return { topicPrefix: `proact/p-int/${plant}`, eventIdPrefix: `${plant.toUpperCase().replace(/[^A-Z0-9]+/g, '-')}-` };
}

/** gateway → basics → connection; leaves the wizard on the connection step, ready to save. */
export async function fillGatewayWizard(page: Page, input: GatewayWizardInput): Promise<void> {
  await expect(page.getByTestId('mqtt-wizard')).toHaveAttribute('data-step', 'gateway');
  await page.fill('#gateway-topic-prefix', input.topicPrefix);
  await page.fill('#gateway-event-id-prefix', input.eventIdPrefix);
  await page.getByTestId('mqtt-next').click();
  await expect(page.getByTestId('mqtt-wizard')).toHaveAttribute('data-step', 'basics');
  await page.fill('#mqtt-name', input.name);
  await page.fill('#mqtt-broker', input.brokerUrl);
  await page.getByTestId('mqtt-next').click();
  await expect(page.getByTestId('mqtt-wizard')).toHaveAttribute('data-step', 'connection');
  await page.fill('#mqtt-user', input.username);
  await page.fill('#mqtt-secret', input.password);
}

/** New connection → the gateway wizard → save; returns once the detail of the new connection shows. */
export async function createGatewayConnection(page: Page, input: GatewayWizardInput): Promise<void> {
  await page.getByTestId('new-connection').click();
  await fillGatewayWizard(page, input);
  await page.getByTestId('connection-save').click();
  await expect(page.getByTestId('connection-detail')).toHaveAttribute('data-source-type', 'mqtt', { timeout: 20_000 });
  await expect(page.getByTestId('connection-secret')).toHaveText('Credential stored (write-only)');
}

export interface GatewayMessage {
  topic: string;
  payload: Record<string, unknown>;
}

/** A `gateway_status` heartbeat (06 §3.4) published now by `gatewayId` in boot `bootId`. */
export function heartbeat(topicPrefix: string, gatewayId: string, bootId: string): GatewayMessage {
  return {
    topic: `${topicPrefix}/status`,
    payload: {
      schema_version: '1.0',
      message_type: 'gateway_status',
      gateway_id: gatewayId,
      boot_id: bootId,
      state: 'ONLINE',
      published_at: new Date().toISOString(),
      heartbeat_interval_s: 60,
      pi_connected: true,
      buffered_messages: 0,
    },
  };
}

/** A `measurement` batch (06 §3.3) of one sample of `point` on `unitCode`, under the journey's event-id prefix. */
export function measurement(input: { topicPrefix: string; eventIdPrefix: string; unitCode: string; point: string; at: Date }): GatewayMessage {
  // 06 §2.2: <SITE>-<PLANT>-<UNIT>-<TYPE>-<key>, 5–8 upper-case segments (`^[A-Z0-9]+(-[A-Z0-9]+){4,7}$`)
  const [day, time] = input.at.toISOString().replace(/[-:.Z]/g, '').split('T');
  const unit = input.unitCode.toUpperCase().replace(/[^A-Z0-9]+/g, '');
  const stamp = `${unit}-MEAS-${day}-T${time}`;
  return {
    topic: `${input.topicPrefix}/measurement/${input.unitCode}`,
    payload: {
      schema_version: '1.0',
      message_type: 'measurement',
      event_id: `${input.eventIdPrefix}${stamp}`,
      event_revision: 1,
      published_at: new Date().toISOString(),
      unit_code: input.unitCode,
      samples: [{ point: input.point, value: 27.84, uom: 't/h', timestamp: input.at.toISOString(), quality: { good: true } }],
    },
  };
}

/** A `downtime_stop` (06 §3.2) of `unitCode`, OPEN since `start`, published at `publishedAt` (default now). */
export function openStop(input: { topicPrefix: string; eventIdPrefix: string; unitCode: string; key: string; start: Date; publishedAt?: Date }): GatewayMessage {
  const unit = input.unitCode.toUpperCase().replace(/[^A-Z0-9]+/g, '');
  return {
    topic: `${input.topicPrefix}/downtime`,
    payload: {
      schema_version: '1.0',
      message_type: 'downtime_stop',
      event_id: `${input.eventIdPrefix}${unit}-DT-${input.key}`,
      event_revision: 1,
      published_at: (input.publishedAt ?? new Date()).toISOString(),
      unit_code: input.unitCode,
      production_date: input.start.toISOString().slice(0, 10),
      status: 'OPEN',
      start_time: input.start.toISOString(),
    },
  };
}

/** Publishes the messages in order at QoS 1 as the simulated gateway user; resolves with the publisher's log. */
export function publishGateway(messages: readonly GatewayMessage[], broker: { url: string; username: string; password: string }): Promise<string> {
  const dir = join(tmpdir(), 'proact-personas');
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `gateway-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.json`);
  writeFileSync(file, JSON.stringify(messages));
  const child = spawn('npx', ['ts-node', '-T', 'scripts/mqtt/publish-gateway.ts', file, '--url', broker.url, '--username', broker.username], {
    cwd: BACKEND,
    env: { ...process.env, MQTT_SIM_PASSWORD: broker.password },
    shell: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return new Promise((resolve, reject) => {
    let output = '';
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`gateway publish did not finish: ${output}`));
    }, 120_000);
    child.stdout?.on('data', (chunk: Buffer) => (output += chunk.toString()));
    child.stderr?.on('data', (chunk: Buffer) => (output += chunk.toString()));
    child.on('exit', (code) => {
      clearTimeout(timer);
      if (code === 0) resolve(output);
      else reject(new Error(`gateway publish exited ${code}: ${output}`));
    });
  });
}

export interface GatewayHealthRead {
  gateways: Array<{ gatewayId: string; offline: boolean }>;
  arrivals: Array<{ messageType: string; unitCode: string; messages: number }>;
  pointIssues: Array<{ point: string; issue: string; samples: number }>;
  alerts: unknown[];
  alertsNextCursor: string | null;
}

/** `GET /v2/connections/:id/gateway-health` (throws unless 200). */
export async function gatewayHealth(token: string, connectionId: string): Promise<GatewayHealthRead> {
  const read = await call<GatewayHealthRead>(token, 'GET', `/v2/connections/${connectionId}/gateway-health`);
  if (read.status !== 200) throw new Error(`gateway health: ${read.status} ${JSON.stringify(read.body)}`);
  return read.body;
}
