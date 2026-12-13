import { test, expect, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { apiLogin, call, command, PLANTS, selectPlant, signIn, signOut } from './support/admin-helpers';

const SARA = 'sara.nouri@demo.acme.com';
const DAVID = 'david.chen@demo.acme.com';
const METROLOGY = 'kaveh.ahmadi@demo.acme.com';
/** a manager approver: the tolerance's second person (Sara wrote the budget, so she may not sign off its tolerance) */
const CHECKER = 'fatima.haddad@demo.acme.com';
const NOTE = `Demo: HDPE governance browser ${randomUUID()}`;
interface Unit { id: string; code: string; name: string; }
let units: Unit[] = [];

/** Pages 38 and 58: the unit is the band's single search field (`UnitBand`); its options are the unit names. */
async function choose(page: Page, testId: string, code: string): Promise<void> {
  const unit = units.find((row) => row.code === code);
  expect(unit).toBeDefined();
  const field = page.getByTestId(testId);
  await field.getByRole('button', { name: 'Open the unit list' }).click();
  await field.getByRole('option', { name: unit!.name, exact: true }).click();
  await expect(field.getByRole('combobox', { name: 'Unit' })).toHaveAttribute('placeholder', unit!.name);
}

test.beforeAll(async () => {
  const session = await apiLogin(SARA);
  const result = await call<{ items: Unit[] }>(session.token, 'GET', '/v2/units?limit=200');
  expect(result.status).toBe(200);
  units = result.body.items;
});

test('accountant filters both units and computes a budget through the server', async ({ page }) => {
  await signIn(page, SARA);
  await page.goto('/measurement-uncertainty');
  for (const code of ['unit100', 'unit200']) {
    await choose(page, 'budget-unit', code);
    await expect(page.getByTestId('budget-card').filter({ hasText: 'Demo: HDPE shift mass balance' })).toHaveCount(1);
  }
  // owner 13 Dec 2026: New budget is its own sub page, a step form whose Next stays closed until the step is complete
  await page.getByTestId('budget-new').click();
  await expect(page).toHaveURL(/\/measurement-uncertainty\/new\?unitId=/);
  const form = page.getByTestId('budget-form');
  const next = form.getByRole('button', { name: 'Next' });
  await expect(next).toBeDisabled();
  await form.getByLabel('Measurement boundary').fill('demo_browser_boundary');
  await next.click();
  const rows = form.getByTestId('budget-component');
  await rows.nth(0).getByLabel('Component', { exact: true }).fill('Demo: meter');
  await rows.nth(0).getByLabel(/^Standard uncertainty u/).fill('0.3');
  await rows.nth(1).getByLabel('Component', { exact: true }).fill('Demo: scale');
  await rows.nth(1).getByLabel(/^Standard uncertainty u/).fill('0.4');
  await next.click();
  await next.click();
  const response = page.waitForResponse((r) => r.url().includes('/uncertainty-budgets/preview') && r.request().method() === 'POST');
  await form.getByTestId('budget-compute').click();
  expect((await response).status()).toBe(200);
  await expect(form.getByTestId('budget-combined')).toContainText('0.5');
  await expect(form.getByTestId('budget-expanded')).toHaveText(/^1\W*t$/);
});

test('metrology approves and a separate accountant adopts a budget through the UI', async ({ page }) => {
  const author = await apiLogin(SARA);
  const unitId = units.find((row) => row.code === 'unit100')!.id;
  const draft = await command<{ id: string }>(author.token, '/v2/uncertainty-budgets', {
    unitId, boundary: 'demo_browser_outlet', uom: 't', components: [
      { kind: 'meter', label: 'Demo: meter', standardUncertainty: '0.3' },
      { kind: 'scale', label: 'Demo: scale', standardUncertainty: '0.4' },
    ], coverageFactor: '2', calibrationRef: 'Demo: test certificate', notes: NOTE,
    effectiveFrom: new Date(Date.now() - 1000).toISOString(), reviewDueAt: new Date(Date.now() + 30 * 86400000).toISOString(),
  });
  expect(draft.status).toBe(201);
  await signIn(page, METROLOGY);
  await page.goto('/measurement-uncertainty');
  await choose(page, 'budget-unit', 'unit100');
  const card = page.getByTestId('budget-card').filter({ hasText: NOTE });
  await card.getByTestId('budget-approve').click();
  await expect(card).toHaveAttribute('data-state', 'approved');
  await expect(card.getByTestId('budget-adopt')).toHaveCount(0);
  await signOut(page);
  await signIn(page, DAVID);
  await page.goto('/measurement-uncertainty');
  await choose(page, 'budget-unit', 'unit100');
  await card.getByTestId('budget-adopt').click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Use as tolerance', exact: true }).click();
  // C02: adopting drafts a tolerance version; it applies only once a second person approves it
  const adopted = card.getByTestId('budget-adopted');
  await expect(adopted).toContainText('Sent for approval');
  const version = /Tolerance version (\d+)/.exec((await adopted.textContent()) ?? '')?.[1];
  expect(version).toBeDefined();
  const pending = page.getByTestId('budget-section').getByTestId('policy-pending').filter({ hasText: `Version ${version} — awaiting approval` });
  await expect(pending).toHaveCount(1);
  await expect(pending.getByTestId('policy-waiting')).toHaveText('Waiting for a second person');
  await expect(pending.getByTestId('policy-approve')).toHaveCount(0);
  await signOut(page);
  await signIn(page, CHECKER);
  await page.goto('/measurement-uncertainty');
  await choose(page, 'budget-unit', 'unit100');
  await pending.getByTestId('policy-approve').click();
  await expect(pending).toHaveCount(0);
  await expect(page.getByTestId('tolerance-in-force')).toContainText(`version\u00a0${version}`);
});

test('viewer can inspect budgets but cannot propose, approve or adopt', async ({ page }) => {
  await signIn(page, 'grace.whitfield@demo.acme.com');
  await selectPlant(page, PLANTS.demo);
  await page.goto('/measurement-uncertainty');
  await choose(page, 'budget-unit', 'unit200');
  await expect(page.getByTestId('budget-card').first()).toBeVisible();
  // page 38 ruling 12: a reader who cannot decide sees no "Reject…" either (it was a disabled button)
  for (const id of ['budget-new', 'budget-approve', 'budget-reject', 'budget-adopt']) await expect(page.getByTestId(id)).toHaveCount(0);
});

test('stream and lot filters follow the selected unit', async ({ page }) => {
  await signIn(page, 'noah.schmidt@demo.acme.com');
  // Streams is a tab of Setup › Profiles & rates: a link of the area's tab row (SETUP_UX_FIXES Phase 3)
  await page.goto('/setup/profiles');
  await page.getByRole('navigation', { name: 'Pages of this setup area' }).getByRole('link', { name: 'Streams', exact: true }).click();
  for (const code of ['unit100', 'unit200']) {
    await page.locator('#streamUnit').selectOption(units.find((row) => row.code === code)!.id);
    await expect(page.getByTestId('unit-stream-row')).toContainText(`Demo: ${code} extrusion stream`);
    await expect(page.getByTestId('unit-streams-tab')).toContainText(`DEMO-${code}-`);
  }
});

test('manager sees the scoped delegation and both status filters work', async ({ page }) => {
  await signIn(page, 'jonas.weber@demo.acme.com');
  await page.goto('/delegations');
  await expect(page.getByTestId('delegations')).toContainText('Demo: planned shutdown leave cover for unit100');
  await page.getByRole('button', { name: 'All', exact: true }).click();
  await expect(page.getByTestId('delegations')).toContainText('Fatima Haddad');
  await page.getByRole('button', { name: 'In force', exact: true }).click();
  await expect(page.getByTestId('delegation-revoke').first()).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('delegations.png'), fullPage: true });
});
