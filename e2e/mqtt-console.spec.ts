import { randomUUID } from 'node:crypto';
import { test, expect, type Page } from '@playwright/test';
import { authenticate } from './test-utils/api-helpers';
import { loginViaUI } from './test-utils/auth-helpers';
import { call, command } from './test-utils/downtime-world';
import { fillBrokerStep, fillGatewayWizard, gatewayNamespace, saveGatewayForm } from './personas/support/gateway-world';
import { revealStep } from './test-utils/step-form';

/**
 * Plan 1.8 WP3 step 5 journey on the integration console MQTT panel (`/connectivity`), on the gateway
 * connection of P3 (step form since 14 Dec 2026, connection page without tabs since 12 Dec 2026): create an MQTT
 * connection through the step form against the Compose broker (the API and worker reach it as `mqtt://mqtt:1883` from inside the Compose network; a local
 * API uses `E2E_MQTT_BROKER_URL=mqtt://localhost:1884`), run the CONNACK test, watch the worker create
 * the subscribe job and connect, pause and resume it, change a session setting through the edit form (the two topics
 * survive), and open Rejected messages filtered to the connection. The topic prefix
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
  endpointConfig: { mqtt: { topics: string[]; keepaliveSeconds?: number }; payloadProfile: { kind?: string; monitoring?: unknown } };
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

  test('connection form → test → subscribe job running → pause / resume → settings → Rejected messages', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    const bodies: string[] = [];
    page.on('response', async (response) => {
      if (!response.url().includes('/api/')) return;
      bodies.push(await response.text().catch(() => ''));
    });
    await loginViaUI(page, SUPER_ADMIN.email, SUPER_ADMIN.password);
    await openConsole(page);

    // 1. step form (owner 14 Dec 2026): Next on Broker waits for a valid broker URL and says why; Advanced is its own step
    await page.getByTestId('new-connection').click();
    await fillBrokerStep(page, { name: connectionName, brokerUrl: 'http://not-a-broker', username: 'lab', password });
    await expect(page.getByTestId('connection-form-next')).toBeDisabled();
    await expect(page.locator('#connection-form-blocked')).toContainText('mqtt://host');
    await expect(page.getByTestId('mqtt-advanced')).toHaveCount(0);
    await fillGatewayWizard(page, { ...gateway, name: connectionName, brokerUrl: BROKER_URL, username: 'lab', password });
    await revealStep(page.getByTestId('mqtt-advanced'));
    await expect(page.getByTestId('mqtt-tls-off')).toBeVisible();
    await saveGatewayForm(page);
    await expect(page.getByTestId('connection-detail')).toHaveAttribute('data-source-type', 'mqtt');
    await expect(page.getByTestId('connection-secret')).toHaveText('Stored');
    const connection = (await connections()).find((row) => row.displayName === connectionName);
    expect(connection).not.toBeUndefined();
    const connectionId = connection?.id ?? '';
    // QA L24: the derived client id `proact-<id>` is internal, so the facts name the broker and topic prefix only
    await expect(page.getByTestId('connection-endpoint')).toHaveText(BROKER_URL);
    await expect(page.getByTestId('connection-facts')).toContainText(gateway.topicPrefix);
    await expect(page.getByTestId('connection-facts')).not.toContainText('Client id');

    // 2. CONNACK test with a throwaway client id
    await page.getByTestId('run-diagnostics').click();
    await expect(page.getByTestId('mqtt-test')).toHaveAttribute('data-health', 'connected', { timeout: 60_000 });
    await expect(page.locator('[data-testid="diagnostic-step"][data-step="connect"]')).toContainText('ok');
    await expect(page.locator('[data-testid="diagnostic-step"][data-step="clientId"]')).toContainText('test-');

    // 3. the worker creates the subscribe job and connects (reconcile every 10 s, heartbeat every 20 s)
    await expect(page.getByTestId('mqtt-status')).toHaveAttribute('data-status', 'connected', { timeout: 90_000 });
    await expect(page.getByTestId('mqtt-last-pla')).toHaveText('None received');
    await expect(page.getByTestId('mqtt-last-downtime')).toHaveText('None received');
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

    // 5. a session setting through the edit step form (step Advanced); the two topics survive; config version bumps
    await page.getByTestId('connection-edit').click();
    const prefixField = page.locator('#gateway-topic-prefix');
    await revealStep(prefixField);
    await expect(prefixField).toHaveValue(gateway.topicPrefix);
    const keepalive = page.locator('#mqtt-keepaliveSeconds');
    await revealStep(keepalive);
    await keepalive.fill('0');
    await expect(page.getByTestId('connection-form-next')).toBeDisabled();
    await expect(page.locator('#connection-form-blocked')).toContainText('Keep-alive');
    await keepalive.fill('45');
    await saveGatewayForm(page);
    const patched = (await connections()).find((row) => row.id === connectionId);
    expect(patched?.endpointConfig.mqtt.topics).toEqual([`${gateway.topicPrefix}/pla`, `${gateway.topicPrefix}/downtime`]);
    expect(patched?.endpointConfig.mqtt.keepaliveSeconds).toBe(45);
    expect(patched?.endpointConfig.payloadProfile).not.toHaveProperty('monitoring');
    // no tabs on the connection page
    await expect(page.getByRole('navigation', { name: 'Connection tabs' })).toHaveCount(0);
    // "Open connection" after the save shows this connection again (owner 14 Dec 2026: its name is the page title)
    await expect(page.getByTestId('connection-detail')).toHaveAttribute('data-connection-id', connectionId);
    await expect(page.getByRole('heading', { level: 1, name: connectionName })).toBeVisible();

    // 6. Rejected messages filtered to this connection (empty for a fresh topic family)
    await page.getByTestId('mqtt-rejected-link').click();
    await expect(page).toHaveURL(new RegExp(`/connectivity\\?tab=rejected&connection=${connectionId}`));
    await expect(page.getByTestId('quarantine-inbox')).toContainText('Nothing is waiting for these filters.');
    await page.screenshot({ path: test.info().outputPath('mqtt-console.png'), fullPage: true });

    // the password never travels back
    expect(bodies.length).toBeGreaterThan(5);
    expect(bodies.filter((body) => body.includes(password))).toEqual([]);
  });
});
