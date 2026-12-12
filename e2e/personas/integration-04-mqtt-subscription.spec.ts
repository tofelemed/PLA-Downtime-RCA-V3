import { test, expect } from '@playwright/test';
import { openStop, publishGateway, type GatewayMessage } from './support/gateway-world';
import { BROKER, CONSOLE_ADMIN, apiLogin, call, DEMO_UNIT_CODE, findConnection, INT_USERS, jobCommand, loadState, openConsole, saveState, selectConnection, subscribeJob, uiLogin, type IntSession, type IntState } from './support/integration-world';

/**
 * INTEGRATION ADMIN persona — journeys 4 (subscription lifecycle) and 5 (connection settings) on the connection the
 * form spec created. The connection page has no tabs since 12 Dec 2026: one Subscription card with the last PLA and
 * downtime message and the received and rejected counts. Omar watches the subscribe job run, publishes an open stop
 * as the simulated gateway and sees Received grow and the last downtime message appear; pauses the job, publishes
 * while paused, resumes and receives the queued messages (persistent session), and leaves it running. Elena then
 * edits a session setting on the one-page form: a keep-alive of 0 s is refused inline under Advanced, a valid one is
 * saved (the two topics survive), and the server refuses a stale If-Match (412).
 */
let state: IntState;
let omar: IntSession;
const sim = { url: BROKER.simUrl, username: BROKER.username, password: BROKER.password };

test.describe.configure({ mode: 'serial', timeout: 300_000 });

const counters = async (token: string, connectionId: string) => (await subscribeJob(token, connectionId))?.health.counters ?? { received: 0, accepted: 0 };
const stopOf = (key: string, start: Date): GatewayMessage =>
  openStop({ topicPrefix: state.namespace, eventIdPrefix: state.eventIdPrefix ?? '', unitCode: DEMO_UNIT_CODE, key, start });

test.describe('Integration admin — MQTT subscription and settings', () => {
  test.beforeAll(async () => {
    state = loadState();
    omar = await apiLogin(INT_USERS.omar);
  });

  test('INT-04a (omar): the job runs; an open stop raises Received and shows as the last downtime message', async ({ page }) => {
    // owner 18 Oct 2026: Integration is SuperAdmin-only; the console UI runs as the SuperAdmin
    await uiLogin(page, CONSOLE_ADMIN);
    await openConsole(page);
    await selectConnection(page, state.connectionName);
    await expect(page.getByTestId('mqtt-status')).toHaveAttribute('data-status', 'connected', { timeout: 90_000 });
    await expect(page.getByTestId('mqtt-status')).toHaveAttribute('data-job-state', 'running');
    const before = await counters(omar.token, state.connectionId);

    await publishGateway([stopOf(`A${state.suffix.toUpperCase()}`, new Date(Date.now() - 5 * 60_000))], sim);
    await expect.poll(async () => (await counters(omar.token, state.connectionId)).received, { intervals: [2_000], timeout: 60_000 }).toBeGreaterThanOrEqual(before.received + 1);
    const received = (await counters(omar.token, state.connectionId)).received;
    await expect(page.getByTestId('mqtt-received')).toHaveText(String(received), { timeout: 30_000 });
    await page.reload();
    await expect(page.getByTestId('mqtt-last-downtime')).not.toContainText('None received', { timeout: 30_000 });
    await page.screenshot({ path: test.info().outputPath('int-04a-subscription.png'), fullPage: true });
  });

  test('INT-04b (omar): pause → publish → resume: the broker queued the messages in the persistent session; left running', async ({ page }) => {
    // owner 18 Oct 2026: Integration is SuperAdmin-only; the console UI runs as the SuperAdmin
    await uiLogin(page, CONSOLE_ADMIN);
    await openConsole(page);
    await selectConnection(page, state.connectionName);
    await expect(page.getByTestId('mqtt-status')).toHaveAttribute('data-status', 'connected', { timeout: 90_000 });
    const before = await counters(omar.token, state.connectionId);

    await jobCommand(page, 'pause', 'P-INT: pause before a planned publish');
    await expect(page.getByTestId('mqtt-status')).toHaveAttribute('data-job-state', 'paused', { timeout: 20_000 });
    await expect.poll(async () => (await subscribeJob(omar.token, state.connectionId))?.health.connected ?? null, { intervals: [2_000], timeout: 60_000 }).toBe(false);

    // while paused: three open stops (distinct event ids)
    const start = Date.now();
    await publishGateway([0, 1, 2].map((minute) => stopOf(`Q${minute}${state.suffix.toUpperCase()}`, new Date(start - (10 - minute) * 60_000))), sim);
    expect((await counters(omar.token, state.connectionId)).received).toBe(before.received); // nothing while paused

    await jobCommand(page, 'resume', 'P-INT: resume, the queued messages must arrive');
    await expect(page.getByTestId('mqtt-status')).toHaveAttribute('data-status', 'connected', { timeout: 90_000 });
    await expect.poll(async () => (await counters(omar.token, state.connectionId)).received, { intervals: [2_000], timeout: 90_000 }).toBeGreaterThanOrEqual(before.received + 3);
    expect((await subscribeJob(omar.token, state.connectionId))?.health.sessionPresent).toBe(true);
    await page.getByTestId('job-trail-toggle').click();
    await expect(page.locator('[data-testid="job-transition"][data-action="pause"]').first()).toBeVisible();
    await expect(page.locator('[data-testid="job-transition"][data-action="resume"]').first()).toBeVisible();
    await page.screenshot({ path: test.info().outputPath('int-04b-resumed.png'), fullPage: true });
    expect((await subscribeJob(omar.token, state.connectionId))?.state).toBe('running');
    saveState({ ...state });
  });

  test('INT-05 (elena): a keep-alive of 0 s is refused inline under Advanced; a valid one is saved on the one-page form', async ({ page }) => {
    const elena = await apiLogin(INT_USERS.elena);
    // owner 18 Oct 2026: Integration is SuperAdmin-only; the console UI runs as the SuperAdmin
    await uiLogin(page, CONSOLE_ADMIN);
    await openConsole(page);
    await selectConnection(page, state.connectionName);
    const versionBefore = (await findConnection(elena.token, state.connectionName))?.configVersion ?? 0;
    await page.getByTestId('connection-edit').click();
    await expect(page.getByTestId('mqtt-connection-form')).toBeVisible();
    await expect(page.locator('#gateway-topic-prefix')).toHaveValue(state.namespace);
    await expect(page.getByTestId('mqtt-advanced')).not.toHaveAttribute('open', '');
    await page.getByTestId('mqtt-advanced').locator('summary').click();
    await page.fill('#mqtt-keepaliveSeconds', '0');
    await page.getByTestId('connection-save').click();
    await expect(page.locator('#mqtt-keepaliveSeconds-error')).toBeVisible();
    await page.screenshot({ path: test.info().outputPath('int-05-keepalive-error.png'), fullPage: true });

    await page.fill('#mqtt-keepaliveSeconds', '45');
    await page.getByTestId('connection-save').click();
    await expect(page.getByTestId('connection-wizard')).toBeHidden({ timeout: 20_000 });
    const patched = await findConnection(elena.token, state.connectionName);
    expect(patched?.endpointConfig.mqtt?.keepaliveSeconds).toBe(45);
    expect(patched?.endpointConfig.mqtt?.topics).toEqual([`${state.namespace}/pla`, `${state.namespace}/downtime`]);
    expect(patched?.endpointConfig.payloadProfile).not.toHaveProperty('monitoring');
    expect(patched?.configVersion).toBeGreaterThan(versionBefore);

    // the row has been changed by the form: version 1 is stale
    const stale = await call<{ code: string }>(elena.token, 'PATCH', `/v2/connections/${state.connectionId}`, { payloadProfilePatch: { schemaVersion: '1.0' } }, { 'If-Match': '"1"' });
    expect(stale.status).toBe(412);

    // the subscription restarts at the new config version and keeps running
    await expect(page.getByTestId('mqtt-status')).toHaveAttribute('data-status', 'connected', { timeout: 90_000 });
  });

  test('INT-05p (elena): the saved setting is shown again after a fresh login', async ({ page }) => {
    // owner 18 Oct 2026: Integration is SuperAdmin-only; the console UI runs as the SuperAdmin
    await uiLogin(page, CONSOLE_ADMIN);
    await openConsole(page);
    await selectConnection(page, state.connectionName);
    await page.getByTestId('connection-edit').click();
    await page.getByTestId('mqtt-advanced').locator('summary').click();
    await expect(page.locator('#mqtt-keepaliveSeconds')).toHaveValue('45');
    // whether the untouched form saves nothing is checked by integration-07-defect-*.spec.ts
  });
});
