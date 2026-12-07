import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { fillDateTime } from './personas/support/codes-finance-ui';
import { expectRefused, expectSodDisabled } from './personas/support/hidden-controls';
import { authenticate } from './test-utils/api-helpers';
import { loginViaUI } from './test-utils/auth-helpers';
import { call } from './test-utils/downtime-world';
import { ensureFinanceTenant, FINANCE_TENANT, FINANCE_AUTHOR, policiesOf, type PolicySummary } from './test-utils/finance-world';

/**
 * Finance screens (plan 2.6 UI, prerequisite of 3.10) at `/finance`, USD only (owner decision 9):
 * - manager@acme.com (manager approver) is refused a valuation policy sign-off with 403 FORBIDDEN_ROLE (SME V1).
 * - Valuation policy in the dedicated "E2E Test Tenant finance": the author (holding both finance roles)
 *   creates a draft reported in USD only and its own approval is refused with 403 SEPARATION_OF_DUTIES.
 *   Demo Plant's policy versions are never touched (checked before / after).
 */
const MANAGER = { email: 'manager@acme.com', password: 'demo123' };
const ADMIN = { email: 'admin@acme.com', password: 'demo123' };

let manager = '';
let demoPolicies: PolicySummary[] = [];
const suffix = Date.now().toString(36);

test.describe.configure({ mode: 'serial', timeout: 180_000 });

/** The reporting currencies of a policy version, read from the server. */
async function currenciesOf(token: string, id: string | undefined): Promise<string[] | undefined> {
  const list = await call<{ items: Array<{ id: string; reportingCurrencies: string[] }> }>(token, 'GET', '/v2/valuation-policies?limit=100');
  return list.body.items.find((policy) => policy.id === id)?.reportingCurrencies;
}

test.describe('Finance — valuation policy approval', () => {
  test.beforeAll(async () => {
    manager = (await authenticate(MANAGER.email, MANAGER.password)).accessToken;
    const flags = await call<{ items: Array<{ key: string; enabled: boolean }> }>(manager, 'GET', '/v2/feature-flags');
    expect(flags.body.items.find((flag) => flag.key === 'v2.codesAdmin')?.enabled, 'v2.codesAdmin must be on for Demo Plant').toBe(true);
    demoPolicies = await policiesOf(manager);
  });

  test('SME V1: a manager approver can no longer sign off a valuation policy (403 FORBIDDEN_ROLE)', async () => {
    const [newest] = demoPolicies;
    expect(newest, 'Demo Plant has a valuation policy version').toBeDefined();
    expectRefused(await call(manager, 'POST', `/v2/valuation-policies/${newest.id}/approve`, {}, { 'Idempotency-Key': randomUUID() }), 'FORBIDDEN_ROLE');
  });

  test("policy: the author's own approval is refused (SEPARATION_OF_DUTIES) in the E2E finance tenant", async ({ page }) => {
    const superAdmin = (await authenticate(ADMIN.email, ADMIN.password)).accessToken;
    const { tenantId, organizationId, author } = await ensureFinanceTenant(superAdmin);
    const notes = `E2E finance SoD ${suffix}`;
    // The saved plant selection is one server-wide app setting (it names Demo Plant, and the header picks
    // the first listed tenant when none is saved); this browser alone reads a selection of the finance
    // tenant, and its writes are dropped, so the shared setting is never changed.
    const selection = { organization: { id: organizationId, name: 'E2E Test Org finance' }, tenant: { id: tenantId, name: FINANCE_TENANT.name, organizationId } };
    await page.route('**/api/app-settings/plantSelection**', (route) =>
      route.request().method() === 'GET' ? route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(selection) }) : route.abort(),
    );
    await loginViaUI(page, FINANCE_AUTHOR.email, FINANCE_AUTHOR.password);
    await page.goto('/finance');
    // page 55: the approvals-and-revaluation note is in each card's help (`recalculation-notice` is gone); the banner shows
    // only while the plant has no approved version, which holds in this tenant (its drafts are never approved)
    await expect(page.getByRole('button', { name: 'About this card: Policy versions', exact: true })).toBeVisible({ timeout: 60_000 });
    await expect(page.getByTestId('policy-banner')).toHaveAttribute('data-approved', 'false', { timeout: 20_000 });

    await page.getByTestId('policy-new').click();
    await fillDateTime(page, 'Starts', '2099-01-01T00:00');
    await page.fill('#policyNotes', notes);
    await page.getByTestId('policy-save').click();
    // saving ends in the result dialog; View opens the version's page
    await page.getByRole('dialog', { name: /^Version \d+ saved \(not approved\)$/ }).getByRole('link', { name: 'View policy version' }).click({ timeout: 20_000 });
    const row = page.getByTestId('policy-detail');
    await expect(row).toHaveAttribute('data-status', 'unapproved', { timeout: 20_000 });
    await expect(row).toContainText('You');

    // the author sees Approve disabled with the separation-of-duties reason; the server refuses her own approval
    await expectSodDisabled(row.getByTestId('policy-approve-start'));
    const drafted = (await policiesOf(author)).find((policy) => policy.notes === notes);
    expectRefused(await call(author, 'POST', `/v2/valuation-policies/${drafted?.id}/approve`, {}, { 'Idempotency-Key': randomUUID() }), 'SEPARATION_OF_DUTIES');
    const created = (await policiesOf(author)).find((policy) => policy.notes === notes);
    expect(created?.approved).toBe(false);
    expect(await currenciesOf(author, created?.id)).toEqual(['USD']);
  });

  test("Demo Plant's valuation policy versions are unchanged by this spec", async () => {
    expect(await policiesOf(manager)).toEqual(demoPolicies);
  });
});
