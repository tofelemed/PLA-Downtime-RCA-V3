import { test, expect } from '@playwright/test';
import { CONSOLE_ADMIN, apiLogin, findConnection, INT_USERS, jobsOf, loadState, openConsole, PREFIX, selectConnection, uiLogin } from './support/integration-world';

/**
 * INTEGRATION ADMIN persona — the formerly failing assertions of journeys 3, 4 and 5 (fixed in 6164e78), kept
 * outside the serial journey files so a regression here never stops a later journey; rewritten for the gateway
 * connection of P3 (contract 1.0, 3.11). Runs after integration-03 and integration-04 (it reads their state file).
 *
 * INT-03d: INT-03b / INT-03c created a connection with a wrong password / without the CA; the worker's subscribe job
 * failed on the non-retryable CONNACK / TLS error at config v1 (`health.configVersion`). Both connections were
 * corrected through the edit wizard (config v2): the host restarts the failed job on its next sweep (audited
 * `config_changed`, failed → running). Formerly the job stayed `failed` with the old error forever.
 *
 * INT-05d: an untouched edit form saves nothing (no PATCH, the config version stays). Formerly the key order of a
 * stored block produced an empty patch and a new config version.
 */
test.describe('Integration admin — formerly failing (fixed in 6164e78)', () => {
  test('INT-03d (omar): a subscription that failed on a wrong password / missing CA recovers once the connection is corrected', async () => {
    const state = loadState();
    const omar = await apiLogin(INT_USERS.omar);
    for (const name of [`${PREFIX}mqtt-badpw-${state.suffix}`, `${PREFIX}mqtt-tls-${state.suffix}`]) {
      const connection = await findConnection(omar.token, name);
      expect(connection?.configVersion, `${name} was corrected (config v2)`).toBeGreaterThanOrEqual(2);
      // formerly failing: the job that failed at config v1 was never restarted after the correction to v2
      await expect.poll(async () => (await jobsOf(omar.token, connection?.id ?? '')).find((job) => job.scope.mode === 'subscribe')?.state ?? 'none', { intervals: [5_000], timeout: 90_000 }).toBe('running');
    }
  });

  test('INT-05d (elena): an untouched edit wizard saves nothing after a fresh login', async ({ page }) => {
    const state = loadState();
    const elena = await apiLogin(INT_USERS.elena);
    const before = (await findConnection(elena.token, state.connectionName))?.configVersion;
    const writes: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes(`/v2/connections/${state.connectionId}`) && request.method() === 'PATCH') writes.push(request.url());
    });
    // owner 18 Oct 2026: Integration is SuperAdmin-only; the console UI runs as the SuperAdmin
    await uiLogin(page, CONSOLE_ADMIN);
    await openConsole(page);
    await selectConnection(page, state.connectionName);
    await page.getByTestId('connection-edit').click();
    await expect(page.locator('#gateway-topic-prefix')).toHaveValue(state.namespace); // the stored settings are there
    await page.screenshot({ path: test.info().outputPath('int-05d-untouched-wizard.png'), fullPage: true });
    await page.getByTestId('connection-save').click();
    await expect(page.getByTestId('connection-wizard')).toBeHidden({ timeout: 20_000 });
    // formerly failing: an untouched profile sent a `{}` patch and bumped the config version
    expect(writes).toEqual([]);
    expect((await findConnection(elena.token, state.connectionName))?.configVersion).toBe(before);
  });
});
