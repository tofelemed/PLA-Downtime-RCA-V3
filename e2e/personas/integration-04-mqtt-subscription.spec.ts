import { test, expect, type Page } from '@playwright/test';
import { gatewayHealth, heartbeat, measurement, publishGateway, type GatewayMessage } from './support/gateway-world';
import { BROKER, CONSOLE_ADMIN, apiLogin, call, DEMO_UNIT_CODE, findConnection, INT_USERS, jobCommand, loadState, newSuffix, openConsole, saveState, selectConnection, subscribeJob, uiLogin, type IntSession, type IntState } from './support/integration-world';

/**
 * INTEGRATION ADMIN persona — journeys 4 (subscription lifecycle) and 5 (gateway settings) on the gateway connection
 * the wizard spec created (P3 3.11: contract 1.0, the gateway tabs of 3.10). Omar watches the subscribe job run,
 * publishes a heartbeat and a measurement batch of an unbound point on the demo unit as the simulated gateway, sees
 * the counters grow, the gateway online on the Gateway health tab and the point listed as needing a signal; pauses
 * the job, publishes while paused, resumes and receives the queued messages (persistent session), and leaves it
 * running. Elena then edits the gateway settings through the edit wizard: a due time of 0 minutes is refused inline,
 * a valid one is saved with a PLA unit (the topic filter survives), and the server refuses the invalid value as well
 * (422) and a stale If-Match (412).
 */
let state: IntState;
let omar: IntSession;
const gatewayId = `gw-p-int-${newSuffix()}`;
const sim = { url: BROKER.simUrl, username: BROKER.username, password: BROKER.password };

test.describe.configure({ mode: 'serial', timeout: 300_000 });

/** Page 56 ruling 16: each counter is a tile (`mqtt-counter-<key>`) holding its label, then its value. */
const counter = (page: Page, key: string) => page.getByTestId('mqtt-counters').getByTestId(`mqtt-counter-${key}`);
const counters = async (token: string, connectionId: string) => (await subscribeJob(token, connectionId))?.health.counters ?? { received: 0, accepted: 0 };
const batchOf = (point: string, at: Date): GatewayMessage =>
  measurement({ topicPrefix: state.namespace, eventIdPrefix: state.eventIdPrefix ?? '', unitCode: DEMO_UNIT_CODE, point, at });

test.describe('Integration admin — MQTT gateway subscription and settings', () => {
  test.beforeAll(async () => {
    state = loadState();
    omar = await apiLogin(INT_USERS.omar);
  });

  test('INT-04a (omar): the job runs; a heartbeat and a measurement batch raise the counters and show on Gateway health', async ({ page }) => {
    // owner 18 Oct 2026: Integration is SuperAdmin-only; the console UI runs as the SuperAdmin
    await uiLogin(page, CONSOLE_ADMIN);
    await openConsole(page);
    await selectConnection(page, state.connectionName);
    await expect(page.getByTestId('mqtt-status')).toHaveAttribute('data-status', 'connected', { timeout: 90_000 });
    await expect(page.getByTestId('mqtt-job-state')).toHaveAttribute('data-state', 'running');
    const before = await counters(omar.token, state.connectionId);

    const point = `P-INT.${state.suffix}.FI1001.PV`;
    await publishGateway([heartbeat(state.namespace, gatewayId, 'boot-a'), batchOf(point, new Date())], sim);
    await expect.poll(async () => (await counters(omar.token, state.connectionId)).received, { intervals: [2_000], timeout: 60_000 }).toBeGreaterThanOrEqual(before.received + 2);
    expect((await counters(omar.token, state.connectionId)).accepted).toBeGreaterThanOrEqual(before.accepted + 2);
    const received = (await counters(omar.token, state.connectionId)).received;
    await expect(counter(page, 'received')).toHaveText(new RegExp(`^Received\\s*${received}$`), { timeout: 30_000 });
    await expect(page.getByTestId('mqtt-last-message')).not.toContainText('none since the data intake last restarted');
    await page.screenshot({ path: test.info().outputPath('int-04a-counters.png'), fullPage: true });

    // the gateway feed: online gateway, the measurement arrival of the demo unit, the unbound point listed
    await expect.poll(async () => (await gatewayHealth(omar.token, state.connectionId)).pointIssues.map((issue) => issue.point), { intervals: [2_000], timeout: 60_000 }).toContain(point);
    await page.getByTestId('tab-gateway-health').click();
    await expect(page.getByTestId('gateway-state').filter({ hasText: gatewayId })).toContainText('Online');
    await expect(page.getByText(point)).toBeVisible();
    await page.screenshot({ path: test.info().outputPath('int-04a-gateway-health.png'), fullPage: true });
    await page.getByTestId('tab-message-types').click();
    await expect(page.getByTestId('gateway-message-types')).toContainText(`${state.namespace}/status`);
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

    // while paused: three batches of a point nobody has seen yet (distinct event ids) and a heartbeat
    const queuedPoint = `P-INT.${state.suffix}.QUEUED.PV`;
    const start = Date.now();
    await publishGateway([0, 1, 2].map((minute) => batchOf(queuedPoint, new Date(start + minute * 60_000))).concat(heartbeat(state.namespace, gatewayId, 'boot-a')), sim);
    expect((await counters(omar.token, state.connectionId)).received).toBe(before.received); // nothing while paused

    await jobCommand(page, 'resume', 'P-INT: resume, the queued messages must arrive');
    await expect(page.getByTestId('mqtt-status')).toHaveAttribute('data-status', 'connected', { timeout: 90_000 });
    await expect.poll(async () => (await counters(omar.token, state.connectionId)).received, { intervals: [2_000], timeout: 90_000 }).toBeGreaterThanOrEqual(before.received + 4);
    expect((await subscribeJob(omar.token, state.connectionId))?.health.sessionPresent).toBe(true);
    await page.getByTestId('mqtt-technical-details').locator('summary').click();
    await expect(page.getByText('Session present on last connect').locator('xpath=..')).toContainText('yes');
    await page.getByTestId('job-trail-toggle').click();
    await expect(page.locator('[data-testid="job-transition"][data-action="pause"]').first()).toBeVisible();
    await expect(page.locator('[data-testid="job-transition"][data-action="resume"]').first()).toBeVisible();
    await page.screenshot({ path: test.info().outputPath('int-04b-resumed.png'), fullPage: true });
    expect((await subscribeJob(omar.token, state.connectionId))?.state).toBe('running');
    // the queued batches are checked by integration-07-defect-burst-lifecycle.spec.ts (a known defect must not stop INT-05)
    saveState({ ...state, queuedPoint });
  });

  test('INT-05 (elena): a due time of 0 minutes is refused inline; a valid one is saved with a PLA unit through the edit wizard', async ({ page }) => {
    const elena = await apiLogin(INT_USERS.elena);
    // owner 18 Oct 2026: Integration is SuperAdmin-only; the console UI runs as the SuperAdmin
    await uiLogin(page, CONSOLE_ADMIN);
    await openConsole(page);
    await selectConnection(page, state.connectionName);
    const versionBefore = (await findConnection(elena.token, state.connectionName))?.configVersion ?? 0;
    await page.getByTestId('connection-edit').click();
    await expect(page.getByTestId('mqtt-wizard')).toHaveAttribute('data-step', 'gateway');
    await expect(page.locator('#gateway-topic-prefix')).toHaveValue(state.namespace);
    await page.fill('#gateway-plaDueMinutes', '0');
    await page.getByTestId('connection-save').click();
    await expect(page.locator('#gateway-plaDueMinutes-error')).toBeVisible();
    await expect(page.getByTestId('mqtt-step-gateway')).toHaveAttribute('data-has-errors', 'true');
    await page.screenshot({ path: test.info().outputPath('int-05-due-error.png'), fullPage: true });

    await page.fill('#gateway-plaDueMinutes', '45');
    await page.locator(`#gateway-pla-${DEMO_UNIT_CODE}`).click();
    await page.getByTestId('connection-save').click();
    await expect(page.getByTestId('connection-wizard')).toBeHidden({ timeout: 20_000 });
    const patched = await findConnection(elena.token, state.connectionName);
    expect(patched?.endpointConfig.payloadProfile?.monitoring).toMatchObject({ plaUnits: [DEMO_UNIT_CODE], plaDueMinutes: 45 });
    expect(patched?.endpointConfig.mqtt?.topics).toEqual([`${state.namespace}/#`]);
    expect(patched?.configVersion).toBeGreaterThan(versionBefore);

    // the server is the judge: the same invalid due time through the API is refused; a stale If-Match is 412
    const invalid = await call<{ code: string }>(
      elena.token,
      'PATCH',
      `/v2/connections/${state.connectionId}`,
      { payloadProfilePatch: { monitoring: { plaDueMinutes: 0 } } },
      { 'If-Match': `"${patched?.rowVersion ?? 0}"` },
    );
    expect(invalid.status).toBe(422);
    expect(JSON.stringify(invalid.body)).toContain('plaDueMinutes');
    // the row has been changed by the wizard and the settings save: version 1 is stale
    const stale = await call<{ code: string }>(elena.token, 'PATCH', `/v2/connections/${state.connectionId}`, { payloadProfilePatch: { schemaVersion: '1.0' } }, { 'If-Match': '"1"' });
    expect(stale.status).toBe(412);
    expect((await findConnection(elena.token, state.connectionName))?.endpointConfig.payloadProfile?.monitoring?.plaDueMinutes).toBe(45);

    // the subscription restarts at the new config version and keeps running
    await page.getByTestId('tab-subscription').click();
    await expect(page.getByTestId('mqtt-status')).toHaveAttribute('data-status', 'connected', { timeout: 90_000 });
  });

  test('INT-05p (elena): the saved gateway settings are shown again after a fresh login', async ({ page }) => {
    // owner 18 Oct 2026: Integration is SuperAdmin-only; the console UI runs as the SuperAdmin
    await uiLogin(page, CONSOLE_ADMIN);
    await openConsole(page);
    await selectConnection(page, state.connectionName);
    await page.getByTestId('connection-edit').click();
    await expect(page.locator('#gateway-plaDueMinutes')).toHaveValue('45');
    await expect(page.locator(`#gateway-pla-${DEMO_UNIT_CODE}`)).toHaveAttribute('data-state', 'checked');
    // whether the untouched wizard saves nothing is checked by integration-07-defect-*.spec.ts
  });
});
