import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { confirmDialog, fillDateTime } from './personas/support/codes-finance-ui';
import { revealStep } from './test-utils/step-form';
import { expectRefused, expectSodDisabled } from './personas/support/hidden-controls';
import { ADMINS, sessionOf } from './personas/support/manager-users';
import { authenticate } from './test-utils/api-helpers';
import { loginViaUI } from './test-utils/auth-helpers';
import { call } from './test-utils/downtime-world';
import { ensureFinanceUsers, FINANCE_APPROVER, financePage, type FinanceUsers } from './test-utils/finance-users';
import { ensureFinanceTenant, FINANCE_TENANT, FINANCE_AUTHOR, policiesOf, type PolicySummary } from './test-utils/finance-world';

/**
 * Finance screens (plan 2.6 UI, prerequisite of 3.10) at `/finance`, USD only (owner decision 9):
 * - manager@acme.com (manager approver) is refused a valuation policy sign-off with 403 FORBIDDEN_ROLE (SME V1).
 * - Valuation policy in the dedicated "E2E Test Tenant finance": the author (holding both finance roles)
 *   creates a draft reported in USD only and its own approval is refused with 403 SEPARATION_OF_DUTIES.
 *   Demo Plant's policy versions are never touched (checked before / after).
 * - Demand status in Demo Plant, USD only (P2 fix wave 7: the coverage of the deleted FX journeys): approving on
 *   screen names the revaluation it queued (SME V7); a later open-ended draft of the same product is refused with
 *   409 VERSION_OVERLAP naming the first, and "supersede" closes the first at the draft's start. Far-future dates
 *   after every earlier run's versions; the versions made are retired at the end.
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
    // the new version is a step form (Valuation view · Economic view · Start · Review)
    await revealStep(page.getByRole('textbox', { name: 'Starts date', exact: true }));
    await fillDateTime(page, 'Starts', '2099-01-01T00:00');
    await revealStep(page.locator('#policyNotes'));
    await page.fill('#policyNotes', notes);
    await revealStep(page.getByTestId('policy-steps-submit'));
    await page.getByTestId('policy-steps-submit').click();
    // saving ends on the result screen; View opens the version's page
    await page.getByRole('link', { name: 'View policy version' }).click({ timeout: 20_000 });
    const row = page.getByTestId('policy-detail');
    await expect(row).toHaveAttribute('data-status', 'unapproved', { timeout: 20_000 });
    await expect(row).toContainText('(you)');

    // the author sees Approve disabled with the separation-of-duties reason; the server refuses her own approval
    await expectSodDisabled(page.getByTestId('policy-approve-start'));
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

interface DemandRow {
  id: string;
  state: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  revaluation?: { status: string; scope: string; from: string; to: string | null } | null;
}

const DEMAND_EVIDENCE = 'E2E finance USD-only journey: overlap, supersede and revaluation (test data)';

/** The demand status versions of a product, as the server lists them. */
async function demandOf(token: string, productId: string): Promise<DemandRow[]> {
  const list = await call<{ items: DemandRow[] }>(token, 'GET', `/v2/demand-statuses?productId=${productId}&limit=200`);
  expect(list.status).toBe(200);
  return list.body.items;
}

async function draftDemand(token: string, productId: string, effectiveFrom: string): Promise<string> {
  const body = { productId, status: 'demand_constrained', evidence: DEMAND_EVIDENCE, effectiveFrom };
  const drafted = await call<DemandRow>(token, 'POST', '/v2/demand-statuses', body, { 'Idempotency-Key': randomUUID() });
  expect(drafted.status, JSON.stringify(drafted.body)).toBe(201);
  return drafted.body.id;
}

const approveDemand = (token: string, id: string, supersede: boolean) =>
  call<DemandRow>(token, 'POST', `/v2/demand-statuses/${id}/approve`, { supersede }, { 'Idempotency-Key': randomUUID() });

test.describe('Finance — demand status overlap, supersede and revaluation (USD only)', () => {
  let finance: FinanceUsers = { maintainer: '', approver: '' };
  let productId = '';
  let year = 0;
  const made: string[] = [];

  test.beforeAll(async () => {
    const anna = await sessionOf(ADMINS.anna);
    finance = await ensureFinanceUsers(anna.token, anna.token, { tenantId: anna.tenantId, organizationId: anna.organizationId });
    const products = await call<{ items: Array<{ id: string; isActive: boolean }> }>(finance.maintainer, 'GET', '/v2/products?limit=50');
    productId = products.body.items.find((product) => product.isActive)?.id ?? '';
    expect(productId, 'Demo Plant has an active product').not.toBe('');
    const years = (await demandOf(finance.maintainer, productId)).filter((row) => row.state !== 'retired').map((row) => Number(row.effectiveFrom.slice(0, 4)));
    year = Math.max(2200, ...years) + 1;
  });

  test.afterAll(async () => {
    for (const id of [...made].reverse()) await call(finance.approver, 'POST', `/v2/demand-statuses/${id}/retire`, {}, { 'Idempotency-Key': randomUUID() });
  });

  test('SME V7: approving on screen names the revaluation it queued', async ({ browser }) => {
    const first = await draftDemand(finance.maintainer, productId, `${year}-01-01T00:00:00Z`);
    made.push(first);
    const page = await financePage(browser, FINANCE_APPROVER);
    await page.goto(`/finance?tab=demand#demand-status-${first}`);
    const row = page.locator(`[id="demand-status-${first}"]`);
    await row.getByTestId('demand-approve').click({ timeout: 60_000 });
    await confirmDialog(page, 'Approve demand status');
    await expect(row.getByTestId('revaluation-queued')).toContainText('Revaluation queued for every unit', { timeout: 20_000 });
    expect((await demandOf(finance.approver, productId)).find((r) => r.id === first)?.state).toBe('approved');
    await page.context().close();
  });

  test('VERSION_OVERLAP: a later open-ended draft is refused (409), then supersede closes the first at its start', async () => {
    const [first] = made;
    const secondFrom = `${year}-07-01T00:00:00.000Z`;
    const second = await draftDemand(finance.maintainer, productId, `${year}-07-01T00:00:00Z`);
    made.push(second);
    const refused = await approveDemand(finance.approver, second, false);
    expect(refused.status).toBe(409);
    expect(JSON.stringify(refused.body)).toContain('VERSION_OVERLAP');
    expect(JSON.stringify(refused.body)).toContain(first);
    const approved = await approveDemand(finance.approver, second, true);
    expect(approved.status, JSON.stringify(approved.body)).toBe(200);
    expect(approved.body.state).toBe('approved');
    expect(approved.body.revaluation).toMatchObject({ status: 'queued', from: secondFrom });
    const rows = await demandOf(finance.approver, productId);
    expect(rows.find((r) => r.id === first)).toMatchObject({ state: 'approved', effectiveTo: secondFrom });
  });
});
