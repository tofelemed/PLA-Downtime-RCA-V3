import { test, expect, type Page } from '@playwright/test';
import { revealStep } from '../test-utils/step-form';
import { createGatewayConnection, fillBrokerStep, gatewayNamespace, saveGatewayForm } from './support/gateway-world';
import { CONSOLE_ADMIN, apiLogin, BROKER, caPem, findConnection, INT_USERS, newSuffix, openConsole, PREFIX, saveState, selectConnection, subscribeJob, uiLogin, type IntSession } from './support/integration-world';

/**
 * INTEGRATION ADMIN persona — journey 3, the MQTT connection step form (Broker → Topics → Advanced → Review, owner
 * 14 Dec 2026) as Omar
 * against the Compose broker's password listener (1885) and TLS listener (8885): a new connection
 * `P-INT-mqtt-…` on its own topic prefix `proact/p-int/main-<suffix>` (subscribed `<prefix>/pla` and
 * `<prefix>/downtime`) with the `proact-sim` credentials typed in the form (write-only; `hasSecret`, never echoed), CONNACK test → success;
 * a connection with a wrong password → the test FAILS with the broker's refusal text and is then
 * corrected; a TLS connection without the CA → the TLS failure with the servername / CA hint, then the
 * CA PEM pasted → success. Every connection stays active; the first one is handed to the later specs.
 */
const suffix = newSuffix();
const main = gatewayNamespace('main', suffix);
const namespace = main.topicPrefix;
const mainName = `${PREFIX}mqtt-${suffix}`;
let omar: IntSession;

test.describe.configure({ mode: 'serial', timeout: 240_000 });

/** The step form → save; returns once the page of the new connection shows. */
async function createMqtt(page: Page, input: { name: string; label: string; brokerUrl: string; password: string }): Promise<void> {
  const { topicPrefix } = input.label === 'main' ? main : gatewayNamespace(input.label, suffix);
  await createGatewayConnection(page, { name: input.name, topicPrefix, brokerUrl: input.brokerUrl, username: BROKER.username, password: input.password });
}

const testStep = (page: Page, step: string) => page.locator(`[data-testid="diagnostic-step"][data-step="${step}"]`);

test.describe('Integration admin — MQTT connection form', () => {
  test.beforeAll(async () => {
    omar = await apiLogin(INT_USERS.omar);
  });

  test('INT-03a (omar): form validation, a new connection on 1885 with the gateway credentials, CONNACK test succeeds, the password never travels back', async ({ page }) => {
    const bodies: string[] = [];
    page.on('response', async (response) => {
      if (!response.url().includes('/api/')) return;
      bodies.push(await response.text().catch(() => ''));
    });
    // owner 18 Oct 2026: Integration is SuperAdmin-only; the console UI runs as the SuperAdmin
    await uiLogin(page, CONSOLE_ADMIN);
    await openConsole(page);

    // validation: a broker URL that is not mqtt(s)://host and a topic prefix outside proact/<site>/<plant> keep their
    // step's Next closed, with the reason, before anything is sent (step form, owner 14 Dec 2026)
    await page.getByTestId('new-connection').click();
    await fillBrokerStep(page, { name: mainName, brokerUrl: 'http://not-a-broker', username: BROKER.username, password: BROKER.password });
    await expect(page.getByTestId('connection-form-next')).toBeDisabled();
    await expect(page.locator('#connection-form-blocked')).toContainText('mqtt://host');
    await page.screenshot({ path: test.info().outputPath('int-03a-broker-validation.png') });
    await page.fill('#mqtt-broker', BROKER.plain);
    const prefix = page.locator('#gateway-topic-prefix');
    await revealStep(prefix);
    await prefix.fill('Plant/HDPE');
    await expect(page.getByTestId('connection-form-next')).toBeDisabled();
    await expect(page.locator('#connection-form-blocked')).toContainText('proact/<site>/<plant>');
    await page.getByRole('button', { name: 'Cancel' }).click();
    // the form holds typed changes, so Cancel asks before it discards them
    await page.getByRole('alertdialog', { name: 'Leave this page?' }).getByRole('button', { name: 'Leave and discard' }).click();
    await expect(page.getByTestId('connection-wizard')).toBeHidden();

    await createMqtt(page, { name: mainName, label: 'main', brokerUrl: BROKER.plain, password: BROKER.password });
    const connection = await findConnection(omar.token, mainName);
    expect(connection).not.toBeNull();
    expect(connection?.hasSecret).toBe(true);
    expect(connection?.isActive).toBe(true);
    expect(connection?.endpointConfig.mqtt?.topics).toEqual([`${namespace}/pla`, `${namespace}/downtime`]);
    expect(connection?.endpointConfig.payloadProfile).toEqual({ kind: 'gateway', topicPrefix: namespace });
    const connectionId = connection?.id ?? '';
    // QA L24: the derived client id `proact-<id>` is internal; the facts name the broker and the gateway prefix
    await expect(page.getByTestId('connection-endpoint')).toHaveText(BROKER.plain);
    await expect(page.getByTestId('connection-facts')).toContainText(namespace);
    await expect(page.getByTestId('connection-facts')).not.toContainText('Client id');
    saveState({ suffix, namespace, eventIdPrefix: main.eventIdPrefix, connectionId, connectionName: mainName });

    await page.getByTestId('run-diagnostics').click();
    await expect(page.getByTestId('mqtt-test')).toHaveAttribute('data-health', 'connected', { timeout: 60_000 });
    await expect(testStep(page, 'connect')).toContainText('ok');
    await expect(testStep(page, 'username')).toContainText(BROKER.username);
    await expect(testStep(page, 'clientId')).toContainText('test-');
    await page.screenshot({ path: test.info().outputPath('int-03a-test-ok.png'), fullPage: true });

    // the worker hosts the subscription (reconcile every 10 s)
    await expect(page.getByTestId('mqtt-status')).toHaveAttribute('data-status', 'connected', { timeout: 90_000 });
    expect((await subscribeJob(omar.token, connectionId))?.state).toBe('running');

    expect(bodies.length).toBeGreaterThan(5);
    expect(bodies.filter((body) => body.includes(BROKER.password))).toEqual([]);
    const storage = await page.evaluate(() => JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage } }));
    expect(storage).not.toContain(BROKER.password);
  });

  test('INT-03b (omar): a wrong password → the test FAILS with the broker refusal; the corrected password → success', async ({ page }) => {
    const name = `${PREFIX}mqtt-badpw-${suffix}`;
    const bodies: string[] = [];
    page.on('response', async (response) => {
      if (!response.url().includes('/api/')) return;
      bodies.push(await response.text().catch(() => ''));
    });
    // owner 18 Oct 2026: Integration is SuperAdmin-only; the console UI runs as the SuperAdmin
    await uiLogin(page, CONSOLE_ADMIN);
    await openConsole(page);
    await createMqtt(page, { name, label: 'badpw', brokerUrl: BROKER.plain, password: `wrong-${suffix}` });
    await page.getByTestId('run-diagnostics').click();
    await expect(page.getByTestId('mqtt-test')).toHaveAttribute('data-health', 'failed', { timeout: 60_000 });
    await expect(page.getByTestId('mqtt-test-message')).toContainText(/Broker refused connection: (BadUserNameOrPassword|NotAuthorized)/);
    await expect(testStep(page, 'connect')).not.toContainText('ok');
    await page.screenshot({ path: test.info().outputPath('int-03b-wrong-password.png'), fullPage: true });

    // the fix: replace the write-only password through the edit step form (the stored one is never shown)
    await page.getByTestId('connection-edit').click();
    await expect(page.locator('#mqtt-secret')).toHaveValue('');
    await page.fill('#mqtt-secret', BROKER.password);
    await saveGatewayForm(page);
    await expect(page.getByTestId('connection-wizard')).toBeHidden();
    await expect(page.getByTestId('connection-detail')).toBeVisible();
    await page.getByTestId('run-diagnostics').click();
    await expect(page.getByTestId('mqtt-test')).toHaveAttribute('data-health', 'connected', { timeout: 60_000 });
    expect((await findConnection(omar.token, name))?.hasSecret).toBe(true);
    expect(bodies.filter((body) => body.includes(`wrong-${suffix}`) || body.includes(BROKER.password))).toEqual([]);
  });

  test('INT-03c (omar): TLS on 8885 without the CA fails with the servername / CA hint; with the CA PEM pasted it connects', async ({ page }) => {
    const name = `${PREFIX}mqtt-tls-${suffix}`;
    // owner 18 Oct 2026: Integration is SuperAdmin-only; the console UI runs as the SuperAdmin
    await uiLogin(page, CONSOLE_ADMIN);
    await openConsole(page);
    await createMqtt(page, { name, label: 'tls', brokerUrl: BROKER.tls, password: BROKER.password });
    await page.getByTestId('run-diagnostics').click();
    await expect(page.getByTestId('mqtt-test')).toHaveAttribute('data-health', 'failed', { timeout: 60_000 });
    await expect(page.getByTestId('mqtt-test-message')).toContainText('TLS handshake failed');
    await expect(page.getByTestId('mqtt-test-message')).toContainText('set tls.servername');
    await expect(page.getByTestId('mqtt-test-message')).toContainText('provide its CA');
    await expect(testStep(page, 'tlsMode')).toContainText('system');
    await page.screenshot({ path: test.info().outputPath('int-03c-tls-no-ca.png'), fullPage: true });

    await page.getByTestId('connection-edit').click();
    // changing the TLS trust of a stored connection requires the password again (SECRET_REQUIRED): step Broker
    await page.fill('#mqtt-secret', BROKER.password);
    // the TLS trust is on step Advanced (mqtts:// only)
    await revealStep(page.getByTestId('mqtt-tls'));
    await page.getByTestId('mqtt-tls-mode').selectOption('caPem');
    await page.fill('#mqtt-ca-pem', caPem());
    await saveGatewayForm(page);
    await expect(page.getByTestId('connection-wizard')).toBeHidden({ timeout: 20_000 });
    await page.getByTestId('run-diagnostics').click();
    await expect(page.getByTestId('mqtt-test')).toHaveAttribute('data-health', 'connected', { timeout: 60_000 });
    await expect(testStep(page, 'tlsMode')).toContainText('caPem');
    await page.screenshot({ path: test.info().outputPath('int-03c-tls-ca-ok.png'), fullPage: true });
    const stored = await findConnection(omar.token, name);
    expect(stored?.endpointConfig.mqtt?.tls?.mode).toBe('caPem');
    expect(stored?.endpointConfig.mqtt?.brokerUrl).toBe(BROKER.tls);
    expect(JSON.stringify(stored)).not.toContain(BROKER.password);
  });

  test('INT-03p (omar): the connections survive a fresh login with their credential flag and topics', async ({ page }) => {
    const fresh = await apiLogin(INT_USERS.omar);
    for (const name of [mainName, `${PREFIX}mqtt-badpw-${suffix}`, `${PREFIX}mqtt-tls-${suffix}`]) {
      const row = await findConnection(fresh.token, name);
      expect(row?.isActive, name).toBe(true);
      expect(row?.hasSecret, name).toBe(true);
    }
    // owner 18 Oct 2026: Integration is SuperAdmin-only; the console UI runs as the SuperAdmin
    await uiLogin(page, CONSOLE_ADMIN);
    await openConsole(page);
    await selectConnection(page, mainName);
    await expect(page.getByTestId('connection-secret')).toHaveText('Stored');
    await expect(page.getByTestId('connection-endpoint')).toContainText(BROKER.plain);
  });
});
