import { randomUUID } from 'node:crypto';
import { test, expect, type Page } from '@playwright/test';
import { authenticate } from './test-utils/api-helpers';
import { loginViaUI } from './test-utils/auth-helpers';
import { call, command } from './test-utils/downtime-world';
import { fillGatewayWizard, gatewayNamespace } from './personas/support/gateway-world';

/**
 * Plan 1.8 WP3 step 5 journey on the integration console MQTT panel (`/connectivity`), on the gateway
 * connection of P3 (contract 1.0, 3.10 / 3.11): create an MQTT gateway
 * connection through the three-step wizard (gateway → basics → connection) against the Compose
 * broker (the API and worker reach it as `mqtt://mqtt:1883` from inside the Compose network; a local
 * API uses `E2E_MQTT_BROKER_URL=mqtt://localhost:1884`), run the CONNACK test, watch the worker create
 * the subscribe job and connect, pause and resume it, change the gateway settings through the edit wizard (the topic
 * filter survives), see the gateway tabs, and see the quarantine tab filtered to the connection. The topic prefix
 * carries a unique suffix so the duplicate-feed guard never trips on an existing lab connection; cleanup stops
 * the job and deactivates the connection. The password never appears in an API response.
 */
const MANAGER = { email: 'manager@acme.com', password: 'demo123' };
/** owner 18 Oct 2026: Integration is SuperAdmin-only, so the console UI steps run as the SuperAdmin */
const SUPER_ADMIN = { email: 'test@example.com', password: 'Test123!@#' };
const BROKER_URL = process.env.E2E_MQTT_BROKER_URL ?? 'mqtt://mqtt:1883';
const BASE_URL = process.env.E2E_BASE_URL;

interface ConnectionRow {
  id: string;
  displayName: string;
  rowVersion: number;
  endpointConfig: { mqtt: { topics: string[] }; payloadProfile: { kind?: string; monitoring?: { plaDueMinutes?: number } } };
}
interface JobRow {
  id: string;
  state: string;
  scope: { mode?: string };
  health: Record<string, unknown>;
}

let manager = '';
let suffix = '';
let connectionName = '';
let gateway = { topicPrefix: '', eventIdPrefix: '' };
const password = `e2e-mqtt-${randomUUID().slice(0, 8)}`;

test.describe.configure({ mode: 'serial', timeout: 240_000 });
if (BASE_URL) test.use({ baseURL: BASE_URL });

const connections = async (): Promise<ConnectionRow[]> =>
  (await call<{ items: ConnectionRow[] }>(manager, 'GET', '/v2/connections?limit=100&includeInactive=true')).body.items;
const jobsOf = async (connectionId: string): Promise<JobRow[]> =>
  (await call<{ items: JobRow[] }>(manager, 'GET', `/v2/ingestion-jobs?connectionId=${connectionId}&limit=100`)).body.items;
const subscribeJob = async (connectionId: string) => (await jobsOf(connectionId)).find((job) => job.scope.mode === 'subscribe') ?? null;

async function openConsole(page: Page): Promise<void> {
  await page.goto('/connectivity');
  await expect(page.getByTestId('integration-console')).toBeVisible({ timeout: 60_000 });
}

async function jobCommand(page: Page, action: 'pause' | 'resume', reason: string): Promise<void> {
  await page.getByTestId(`job-${action}`).click();
  await page.fill('#job-reason', reason);
  await page.getByTestId('job-command-confirm').click();
}

test.describe('Integration console — MQTT panel (plan 1.8 step 5)', () => {
  test.beforeAll(async () => {
    const session = await authenticate(MANAGER.email, MANAGER.password);
    manager = session.accessToken;
    suffix = randomUUID().slice(0, 8);
    connectionName = `E2E MQTT ${suffix}`;
    gateway = gatewayNamespace('console', suffix);
  });

  test.afterAll(async () => {
    const connection = (await connections()).find((row) => row.displayName === connectionName);
    if (!connection) return;
    const job = await subscribeJob(connection.id);
    if (job && job.state !== 'stopped') await command(manager, `/v2/ingestion-jobs/${job.id}/stop`, { reason: 'E2E MQTT cleanup' });
    const latest = (await connections()).find((row) => row.id === connection.id);
    await call(manager, 'PATCH', `/v2/connections/${connection.id}`, { isActive: false }, { 'If-Match': `"${latest?.rowVersion ?? connection.rowVersion}"` });
  });

  test('gateway wizard → test → subscribe job running → pause / resume → gateway settings → gateway tabs → quarantine tab', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    const bodies: string[] = [];
    page.on('response', async (response) => {
      if (!response.url().includes('/api/')) return;
      bodies.push(await response.text().catch(() => ''));
    });
    await loginViaUI(page, SUPER_ADMIN.email, SUPER_ADMIN.password);
    await openConsole(page);

    // 1. wizard: gateway (unique topic prefix) → basics (the broker URL is checked inline) → connection (write-only password)
    await page.getByTestId('new-connection').click();
    await page.getByTestId('source-type-mqtt').click();
    await expect(page.getByTestId('mqtt-wizard')).toHaveAttribute('data-step', 'gateway');
    await page.fill('#gateway-topic-prefix', gateway.topicPrefix);
    await page.fill('#gateway-event-id-prefix', gateway.eventIdPrefix);
    await page.getByTestId('mqtt-next').click();
    await page.fill('#mqtt-name', connectionName);
    await page.fill('#mqtt-broker', 'http://not-a-broker');
    await page.getByTestId('mqtt-next').click();
    await expect(page.getByTestId('mqtt-wizard')).toHaveAttribute('data-step', 'basics');
    await expect(page.locator('#mqtt-broker-error')).toContainText('mqtt://host');
    await page.getByTestId('mqtt-step-gateway').click();
    await fillGatewayWizard(page, { ...gateway, name: connectionName, brokerUrl: BROKER_URL, username: 'lab', password });
    await expect(page.getByTestId('mqtt-tls-off')).toBeVisible();
    await page.getByTestId('connection-save').click();
    await expect(page.getByTestId('connection-detail')).toHaveAttribute('data-source-type', 'mqtt');
    await expect(page.getByTestId('connection-secret')).toHaveText('Credential stored (write-only)');
    const connection = (await connections()).find((row) => row.displayName === connectionName);
    expect(connection).not.toBeUndefined();
    const connectionId = connection?.id ?? '';
    // QA L24: the derived client id `proact-<id>` is internal, so the band names the gateway prefix only (step 3 reads the id)
    await expect(page.getByTestId('connection-endpoint')).toContainText(`gateway ${gateway.topicPrefix}`);
    await expect(page.getByTestId('connection-endpoint')).not.toContainText('client id');

    // 2. CONNACK test with a throwaway client id
    await page.getByTestId('run-diagnostics').click();
    await expect(page.getByTestId('mqtt-test')).toHaveAttribute('data-health', 'connected', { timeout: 60_000 });
    await expect(page.locator('[data-testid="diagnostic-step"][data-step="connect"]')).toContainText('ok');
    await expect(page.locator('[data-testid="diagnostic-step"][data-step="clientId"]')).toContainText('test-');

    // 3. the worker creates the subscribe job and connects (reconcile every 10 s, heartbeat every 20 s)
    await expect(page.getByTestId('mqtt-status')).toHaveAttribute('data-status', 'connected', { timeout: 90_000 });
    await page.getByTestId('mqtt-technical-details').locator('summary').click();
    await expect(page.getByTestId('mqtt-client-id')).toHaveText(`proact-${connectionId}`);
    const running = await subscribeJob(connectionId);
    expect(running?.state).toBe('running');
    expect(running?.health.connected).toBe(true);

    // 4. pause really disconnects (session kept), resume reconnects; both audited
    await jobCommand(page, 'pause', 'E2E: pause the subscription');
    await expect(page.getByTestId('mqtt-status')).toHaveAttribute('data-job-state', 'paused', { timeout: 20_000 });
    await expect.poll(async () => (await subscribeJob(connectionId))?.health.connected ?? null, { timeout: 60_000 }).toBe(false);
    await jobCommand(page, 'resume', 'E2E: resume the subscription');
    await expect(page.getByTestId('mqtt-status')).toHaveAttribute('data-status', 'connected', { timeout: 90_000 });
    await page.getByTestId('job-trail-toggle').click();
    await expect(page.locator('[data-testid="job-transition"][data-action="pause"]')).toBeVisible();
    await expect(page.locator('[data-testid="job-transition"][data-action="resume"]')).toBeVisible();

    // 5. gateway settings through the edit wizard; the topic filter survives; config version bumps
    await page.getByTestId('connection-edit').click();
    await expect(page.locator('#gateway-topic-prefix')).toHaveValue(gateway.topicPrefix);
    await page.fill('#gateway-plaDueMinutes', '0');
    await page.getByTestId('connection-save').click();
    await expect(page.locator('#gateway-plaDueMinutes-error')).toBeVisible();
    await page.fill('#gateway-plaDueMinutes', '45');
    await page.getByTestId('connection-save').click();
    await expect(page.getByTestId('connection-wizard')).toBeHidden({ timeout: 20_000 });
    const patched = (await connections()).find((row) => row.id === connectionId);
    expect(patched?.endpointConfig.mqtt.topics).toEqual([`${gateway.topicPrefix}/#`]);
    expect(patched?.endpointConfig.payloadProfile).toMatchObject({ kind: 'gateway', monitoring: { plaDueMinutes: 45 } });
    // the gateway tabs: no heartbeat yet, the four message types under this prefix, no aliases
    await page.getByTestId('tab-gateway-health').click();
    await expect(page.getByTestId('gateway-health')).toContainText('Not reported: no heartbeat has arrived from a gateway.');
    await page.getByTestId('tab-message-types').click();
    await expect(page.getByTestId('gateway-message-types')).toContainText(`${gateway.topicPrefix}/pla`);
    await page.getByTestId('tab-code-aliases').click();
    await expect(page.getByTestId('gateway-code-aliases')).toContainText('No aliases');
    // the connection page still shows this connection after the save (page 56: its name is the band's connection field)
    await expect(page.getByTestId('connection-detail')).toHaveAttribute('data-connection-id', connectionId);
    await expect(page.getByTestId('connection-select').getByRole('combobox', { name: 'Connection' })).toHaveAttribute('placeholder', connectionName);

    // 6. quarantine tab is filtered to this connection (empty for a fresh topic family); page 56 ruling 23: pinned, no connection select
    await page.getByTestId('tab-mqtt-quarantine').click();
    await expect(page).toHaveURL(new RegExp(`/connectivity/connections/${connectionId}\\?tab=quarantine`));
    await expect(page.getByTestId('q-connection')).toHaveCount(0);
    await expect(page.getByTestId('quarantine-inbox')).toContainText('Nothing is waiting for these filters.');
    await page.screenshot({ path: test.info().outputPath('mqtt-console.png'), fullPage: true });

    // the password never travels back
    expect(bodies.length).toBeGreaterThan(5);
    expect(bodies.filter((body) => body.includes(password))).toEqual([]);
  });
});
