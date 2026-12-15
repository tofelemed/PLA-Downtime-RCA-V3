import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, type Page } from '@playwright/test';
import { revealStep } from '../../test-utils/step-form';

/**
 * The gateway side of the MQTT journeys (P3 3.11; connection step form since 14 Dec 2026): the console's connection
 * form, messages built for a journey's own topic prefix and event ids, and a publisher
 * (`scripts/mqtt/publish-gateway.ts`, as the simulated gateway user of the Compose broker).
 */
const BACKEND = join(process.cwd(), 'server', 'pro-act-backend');

export interface GatewayWizardInput {
  name: string;
  /** `proact/<site>/<plant>`, lower case; subscribed as `<prefix>/pla` and `<prefix>/downtime` */
  topicPrefix: string;
  brokerUrl: string;
  username: string;
  password: string;
}

/**
 * A journey's own namespace: `proact/p-int/<label>-<suffix>` and an event-id prefix for its messages
 * (`proact/p-int/x` → `P-INT-X-`; only the journey's ids, the connection stores no event-id prefix since 12 Dec 2026).
 */
export function gatewayNamespace(label: string, suffix: string): { topicPrefix: string; eventIdPrefix: string } {
  const plant = `${label}-${suffix}`.toLowerCase().replace(/[^a-z0-9_-]/g, '-');
  const topicPrefix = `proact/p-int/${plant}`;
  const words = topicPrefix.split('/').slice(1).join('-').toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean);
  return { topicPrefix, eventIdPrefix: `${words.join('-')}-` };
}

/** Step "Broker" of the connection step form (owner 14 Dec 2026): name, broker, user, password. */
export async function fillBrokerStep(page: Page, input: Omit<GatewayWizardInput, 'topicPrefix'>): Promise<void> {
  await expect(page.getByTestId('mqtt-connection-form')).toBeVisible();
  await page.fill('#mqtt-name', input.name);
  await page.fill('#mqtt-broker', input.brokerUrl);
  await page.fill('#mqtt-user', input.username);
  await page.fill('#mqtt-secret', input.password);
}

/** Steps "Broker" and "Topics" of the connection step form; the Advanced step keeps its defaults. */
export async function fillGatewayWizard(page: Page, input: GatewayWizardInput): Promise<void> {
  await fillBrokerStep(page, input);
  const prefix = page.locator('#gateway-topic-prefix');
  await revealStep(prefix);
  await prefix.fill(input.topicPrefix);
}

/** Next to Review, save, then "Open connection" from the success screen (`Connection created` / `Connection saved`). */
export async function saveGatewayForm(page: Page): Promise<void> {
  const submit = page.getByTestId('connection-form-submit');
  await revealStep(submit);
  await submit.click();
  await expect(page.getByTestId('step-result-success')).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('connection-saved-open').click();
}

/** New connection → the connection step form → save → the new connection's page. */
export async function createGatewayConnection(page: Page, input: GatewayWizardInput): Promise<void> {
  await page.getByTestId('new-connection').click();
  await fillGatewayWizard(page, input);
  await saveGatewayForm(page);
  await expect(page.getByTestId('connection-detail')).toHaveAttribute('data-source-type', 'mqtt', { timeout: 20_000 });
  await expect(page.getByTestId('connection-secret')).toHaveText('Stored');
}

export interface GatewayMessage {
  topic: string;
  payload: Record<string, unknown>;
}

/** An OPEN stop of `unitCode` since `start` on `<prefix>/downtime` (`docs/MQTT_PAYLOADS_FOR_OT.md` §1). */
export function openStop(input: { topicPrefix: string; eventIdPrefix: string; unitCode: string; key: string; start: Date }): GatewayMessage {
  const unit = input.unitCode.toUpperCase().replace(/[^A-Z0-9]+/g, '');
  return {
    topic: `${input.topicPrefix}/downtime`,
    payload: {
      event_id: `${input.eventIdPrefix}${unit}-DT-${input.key}`,
      event_revision: 1,
      status: 'OPEN',
      unit_code: input.unitCode,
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
