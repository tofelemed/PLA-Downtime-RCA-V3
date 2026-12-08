import { test, expect, type Page } from '@playwright/test';
import { expectRefused } from './support/hidden-controls';
import { heartbeat, openStop, publishGateway, type GatewayMessage } from './support/gateway-world';
import { apiLogin, BROKER, call, command, CONSOLE_ADMIN, DEMO_UNIT_CODE, exceptionsOf, INT_USERS, loadState, NOAH, openConsole, selectConnection, subscribeJob, uiLogin, type IntSession, type IntState } from './support/integration-world';

/**
 * INTEGRATION ADMIN persona — journey 6, the quarantine. Omar publishes, as the simulated gateway in the connection's
 * topic prefix, a stop with a second that does not exist, a stop published an hour in the future and a message on a
 * topic no message type has: each is quarantined (schema_invalid / future_timestamp / topic_shape) while the session
 * stays connected and the fourth, healthy heartbeat is accepted. The Quarantine tab of the connection is filtered to
 * it and shows the three rows; one is closed as irrecoverable with an audited reason (a state change, never a
 * delete). Noah (plain Engineer) has no console (the server still refuses a resolve with 403 and hides the raw
 * payload). Owner 18 Oct 2026: Integration is SuperAdmin-only, so the console UI steps run as CONSOLE_ADMIN; the API
 * checks keep Omar's and Noah's tokens. Contract 1.0 messages since P8 8.1c (the contract-v1 simulator is deleted).
 */
const POISON_CODES = ['schema_invalid', 'future_timestamp', 'topic_shape'] as const;
let state: IntState;
let omar: IntSession;

test.describe.configure({ mode: 'serial', timeout: 240_000 });

const row = (page: Page, code: string) => page.locator(`[data-testid="exception-row"][data-code="${code}"]`).first();

/** Page 56 ruling 23: the connection's Quarantine tab is pinned to it, so it has no connection select. */
async function expectPinnedQuarantine(page: Page): Promise<void> {
  await expect(page).toHaveURL(new RegExp(`/connectivity/connections/${state.connectionId}\\?tab=quarantine`));
  await expect(page.getByTestId('q-connection')).toHaveCount(0);
}

async function openConnectionQuarantine(page: Page): Promise<void> {
  await uiLogin(page, CONSOLE_ADMIN);
  await openConsole(page);
  await selectConnection(page, state.connectionName);
  await page.getByTestId('tab-mqtt-quarantine').click();
  await expectPinnedQuarantine(page);
}

/** The three refused messages and the healthy heartbeat, in the journey's own topic prefix and event-id namespace. */
function poisonMessages(): GatewayMessage[] {
  const namespace = { topicPrefix: state.namespace, eventIdPrefix: state.eventIdPrefix ?? 'P-INT-', unitCode: DEMO_UNIT_CODE };
  const start = new Date(Date.now() - 10 * 60_000);
  const unreal = openStop({ ...namespace, key: `S60-${state.suffix}`.toUpperCase(), start });
  unreal.payload.start_time = `${start.toISOString().slice(0, 17)}60Z`;
  const future = openStop({ ...namespace, key: `FUT-${state.suffix}`.toUpperCase(), start, publishedAt: new Date(Date.now() + 3_600_000) });
  const unknownTopic = { topic: `${state.namespace}/alarms`, payload: { schema_version: '1.0', message_type: 'alarm' } };
  return [unreal, future, unknownTopic, heartbeat(state.namespace, `p-int-gw-${state.suffix}`.toLowerCase(), '20261208T000000Z')];
}

test.describe('Integration admin — quarantine', () => {
  test.beforeAll(async () => {
    state = loadState();
    omar = await apiLogin(INT_USERS.omar);
  });

  test('INT-06a (omar): refused gateway messages fill the quarantine of the connection; the session survives; one row is closed as irrecoverable', async ({ page }) => {
    await uiLogin(page, CONSOLE_ADMIN);
    await openConsole(page);
    await selectConnection(page, state.connectionName);
    await expect(page.getByTestId('mqtt-status')).toHaveAttribute('data-status', 'connected', { timeout: 90_000 });
    const before = (await subscribeJob(omar.token, state.connectionId))?.health.counters ?? { received: 0, quarantined: 0 };

    await publishGateway(poisonMessages(), { url: BROKER.simUrl, username: BROKER.username, password: BROKER.password });
    await expect.poll(async () => {
      const open = await exceptionsOf(omar.token, state.connectionId, 'open');
      return POISON_CODES.filter((code) => open.some((item) => item.errorCode === code)).length;
    }, { intervals: [2_000], timeout: 90_000 }).toBe(POISON_CODES.length);
    // the counters travel with the worker's heartbeat (every 20 s), the exceptions are stored at once
    await expect.poll(async () => (await subscribeJob(omar.token, state.connectionId))?.health.counters.quarantined ?? 0, { intervals: [2_000], timeout: 60_000 }).toBeGreaterThanOrEqual(before.quarantined + 3);
    const job = await subscribeJob(omar.token, state.connectionId);
    expect(job?.state).toBe('running');
    expect(job?.health.connected).toBe(true);
    expect(job?.health.counters.received).toBeGreaterThanOrEqual(before.received + 4);

    await page.getByTestId('tab-mqtt-quarantine').click();
    await expectPinnedQuarantine(page);
    await expect(async () => {
      await page.getByTestId('quarantine-refresh').click();
      for (const code of POISON_CODES) await expect(row(page, code)).toBeVisible({ timeout: 3_000 });
    }).toPass({ timeout: 60_000 });
    await page.screenshot({ path: test.info().outputPath('int-06a-quarantine.png'), fullPage: true });

    // the row opens the item's own page (/connectivity/quarantine/:id)
    const exceptionId = await row(page, 'schema_invalid').getAttribute('data-exception-id');
    await row(page, 'schema_invalid').click();
    const detail = page.getByTestId('exception-detail');
    await expect(detail).toHaveAttribute('data-code', 'schema_invalid');
    await expect(detail).toHaveAttribute('data-state', 'open');
    await page.getByRole('button', { name: 'Technical detail', exact: true }).click(); // the card starts collapsed
    await expect(page.getByTestId('raw-payload')).toBeVisible();
    await expect(page.getByTestId('exception-irrecoverable')).toBeDisabled(); // a reason is required
    await page.fill('#resolve-reason', 'P-INT: a stop with a second that does not exist, nothing to replay');
    await page.getByTestId('exception-irrecoverable').click();
    // closing for good is confirmed first
    await page.getByRole('alertdialog').getByRole('button', { name: 'Mark irrecoverable' }).click();
    // the actions say "Closed as irrecoverable." until the detail refetches, then the detail says "This item is irrecoverable."
    await expect(page.getByText(/Closed as irrecoverable\.|This item is irrecoverable\./)).toBeVisible({ timeout: 20_000 });
    await expect(detail).toHaveAttribute('data-state', 'irrecoverable', { timeout: 20_000 });
    await expect.poll(async () => (await exceptionsOf(omar.token, state.connectionId, 'irrecoverable')).some((item) => item.id === exceptionId), { intervals: [2_000], timeout: 30_000 }).toBe(true);
    const stillOpen = await exceptionsOf(omar.token, state.connectionId, 'open');
    for (const code of ['future_timestamp', 'topic_shape']) expect(stillOpen.some((item) => item.errorCode === code), code).toBe(true);
    const closed = await call<{ state: string; raw: { payloadVisible: boolean } | null }>(omar.token, 'GET', `/v2/ingestion-exceptions/${exceptionId}`);
    expect(closed.body.state).toBe('irrecoverable');
    expect(JSON.stringify(closed.body)).not.toContain('"password"');
  });

  test('INT-06b (noah): a non-SuperAdmin has no console; the server refuses a resolve (403) and hides the raw payload', async ({ page }) => {
    const noah = await apiLogin(NOAH);
    const item = (await exceptionsOf(noah.token, state.connectionId, 'open')).find((entry) => entry.errorCode === 'future_timestamp');
    expect(item, 'the future_timestamp row of INT-06a is still open').toBeDefined();
    const exceptionId = item!.id;
    await uiLogin(page, NOAH);
    await expect(page.locator('nav a[href="/connectivity"]')).toHaveCount(0);
    // owner 18 Oct 2026: Integration is SuperAdmin-only; a direct visit renders no exception detail
    await page.goto(`/connectivity/quarantine/${exceptionId}`);
    await expect(page.getByRole('heading', { name: 'Connectivity', level: 1 })).toBeVisible({ timeout: 60_000 });
    await expect(page.getByTestId('exception-detail')).toHaveCount(0);
    await expect(page.getByTestId('raw-payload')).toHaveCount(0);
    await page.screenshot({ path: test.info().outputPath('int-06b-noah-no-console.png'), fullPage: true });
    expectRefused(await command(noah.token, `/v2/ingestion-exceptions/${exceptionId}/resolve`, { action: 'irrecoverable', reason: 'P-INT: engineer attempt' }), 'FORBIDDEN_ROLE');
    const detail = await call<{ state: string; raw: { payloadVisible: boolean } | null }>(noah.token, 'GET', `/v2/ingestion-exceptions/${exceptionId}`);
    expect(detail.status).toBe(200);
    expect(detail.body.state).toBe('open');
    expect(detail.body.raw?.payloadVisible ?? false).toBe(false);
  });

  test('INT-06p (SuperAdmin console): the closed row stays irrecoverable and the others stay open after a fresh login', async ({ page }) => {
    await openConnectionQuarantine(page);
    await page.locator('#q-state').selectOption('irrecoverable');
    await expect(async () => {
      await page.getByTestId('quarantine-refresh').click();
      await expect(row(page, 'schema_invalid')).toBeVisible({ timeout: 3_000 });
    }).toPass({ timeout: 30_000 });
    await row(page, 'schema_invalid').click();
    await expect(page.getByTestId('exception-detail')).toHaveAttribute('data-state', 'irrecoverable');
    await expect(page.getByText('This item is irrecoverable.')).toBeVisible();
    await page.goBack();
    await page.locator('#q-state').selectOption('open');
    await expect(row(page, 'topic_shape')).toBeVisible({ timeout: 20_000 });
  });
});
