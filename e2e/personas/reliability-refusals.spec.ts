import { test, expect } from '@playwright/test';
import { expectHidden, expectRefused } from './support/hidden-controls';
import { apiLogin, call, command, day, DEMO_PLANT, newSuffix, openCase, PREFIX, REL_USERS, uiLogin, type RelSession } from './support/reliability-world';
import { revealStep } from '../test-utils/step-form';

/**
 * RELIABILITY ENGINEER persona — journey 6 (refusals) plus the validation and persistence checks the
 * brief asks for. A reliability engineer (legacy Engineer + `reliability_engineer`) may open RCA cases
 * but is neither `manager_approver` nor `master_data_admin`: approving plans / periods and authoring
 * codes are refused with 403 FORBIDDEN_ROLE; where a screen exists (Codes &
 * Rules) the write control is not offered at all. Users: Sebastian (refusals), Leila (validation + persistence).
 */
const suffix = newSuffix();
let sebastian: RelSession;

test.describe.configure({ mode: 'serial', timeout: 180_000 });

test.describe('Reliability engineer — refusals, validation, persistence', () => {
  test.beforeAll(async () => {
    sebastian = await apiLogin(REL_USERS.sebastian);
    expect(sebastian.tenantId).toBe(DEMO_PLANT);
  });

  test('R1 (sebastian): Codes & Rules shows the codes without New code, and the server refuses a create with 403', async ({ page }) => {
    await uiLogin(page, REL_USERS.sebastian);
    await page.goto('/master-data/codes-rules');
    await expect(page.getByTestId('codes-admin')).toBeVisible({ timeout: 60_000 });
    await expect(page.getByTestId('code-row').first()).toBeVisible({ timeout: 30_000 }); // reads are allowed
    await expectHidden(page.getByTestId('code-new'));
    await page.screenshot({ path: test.info().outputPath('r1-codes-read-only.png'), fullPage: true });
    expectRefused(await command(sebastian.token, '/v2/reason-codes', { code: `${PREFIX}CODE-${suffix}`, name: `${PREFIX}reliability engineer attempt` }), 'FORBIDDEN_ROLE');
    const codes = await call<{ items: Array<{ code: string }> }>(sebastian.token, 'GET', '/v2/reason-codes?limit=500');
    expect(codes.status).toBe(200);
    expect(codes.body.items.map((item) => item.code)).not.toContain(`${PREFIX}CODE-${suffix}`);
  });

  test('R2 (sebastian): approving a plan or a period and editing a code answer 403 FORBIDDEN_ROLE', async () => {
    const plans = await call<{ items: Array<{ id: string }> }>(sebastian.token, 'GET', '/v2/production-plans?limit=1');
    expect(plans.status).toBe(200);
    expect(plans.body.items.length, 'Demo Plant has at least one plan to try approving').toBeGreaterThan(0);
    const plan = await command<{ code: string }>(sebastian.token, `/v2/production-plans/${plans.body.items[0].id}/approve`, {});
    expect(plan.status).toBe(403);
    expect(plan.body.code).toBe('FORBIDDEN_ROLE');

    const periods = await call<{ items: Array<{ id: string }> }>(sebastian.token, 'GET', '/v2/production-periods?limit=1');
    expect(periods.status).toBe(200);
    expect(periods.body.items.length).toBeGreaterThan(0);
    const period = await command<{ code: string }>(sebastian.token, `/v2/production-periods/${periods.body.items[0].id}/approve`, {});
    expect(period.status).toBe(403);
    expect(period.body.code).toBe('FORBIDDEN_ROLE');

    const code = await command<{ code: string }>(sebastian.token, '/v2/reason-codes', { code: `${PREFIX}API-${suffix}`, name: 'refused' });
    expect(code.status).toBe(403);
    expect(code.body.code).toBe('FORBIDDEN_ROLE');
  });

  test('R3 (sebastian): the Engineer menu offers standby equipment but no administrative screens', async ({ page }) => {
    await uiLogin(page, REL_USERS.sebastian);
    const nav = page.locator('nav').first();
    // collapsed, the sidebar's icon-only links carry no accessible name (UX observation); expand it first
    await nav.getByRole('button', { name: 'Expand sidebar' }).click();
    // the sidebar groups start collapsed except Overview (redesign): open the three this check reads
    for (const name of ['Asset reliability', 'Daily operations', 'Configuration']) {
      const group = nav.getByRole('button', { name, exact: true });
      if ((await group.getAttribute('aria-expanded')) !== 'true') await group.click();
    }
    await expect(nav.getByRole('link', { name: 'RCA analysis' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Knowledge base' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Event Hub' })).toBeVisible();
    // standby log and work orders: Setup › Production rules and Reliability › Work-order operations (21 Oct 2026)
    await expect(nav.getByRole('link', { name: 'Production rules' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Work-order operations' })).toBeVisible();
    await expect(nav.getByRole('link', { name: /User management|Admin panel|Settings/ })).toHaveCount(0);
  });

  test('V1 (leila): a new case needs a title; an action whose verification window ends before it starts is refused with the field error', async ({ page }) => {
    await uiLogin(page, REL_USERS.leila);
    await page.goto('/rca');
    await expect(page.getByTestId('rca-v2')).toBeVisible({ timeout: 60_000 });
    await page.getByTestId('new-case').click();
    // Start investigation is a step form on its own page (/rca/new, owner P03 D10): a missing title keeps Next closed
    const fields = page.getByTestId('new-case-fields');
    await expect(fields).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId('start-steps-next'), 'a new case needs a title').toBeDisabled();
    await fields.locator('#case-title').fill(`${PREFIX}validation-${suffix}`);
    await fields.locator('#case-description').fill('Case opened to exercise the validation errors of the action form');
    const create = page.getByTestId('start-steps-submit');
    await revealStep(create);
    await create.click();
    await page.getByTestId('start-open-case').click();
    await expect(page.getByRole('combobox', { name: 'Investigation' })).toHaveAttribute('placeholder', `${PREFIX}validation-${suffix}`, { timeout: 30_000 }); // the header dropdown names the open case
    await expect(page.getByTestId('case-status')).toHaveText('Draft');
    const caseId = /\/rca\/([^/?#]+)/.exec(new URL(page.url()).pathname)?.[1] ?? '';
    expect(caseId).not.toBe('');

    // Add action is a step form (Action · Verification plan · Claim · Review) on /rca/<id>/actions/new
    await page.getByTestId('tab-actions').click();
    await page.getByTestId('add-action-link').click();
    const form = page.getByTestId('action-form');
    await form.locator('#action-title').fill(`${PREFIX}bad-window-${suffix}`);
    await revealStep(form.locator('#action-window-start'));
    await form.locator('#action-window-start').fill(day(-5));
    await form.locator('#action-window-end').fill(day(-20));
    const add = page.getByTestId('action-form-submit');
    await revealStep(add);
    await add.click();
    const error = page.getByTestId('rca-refusal');
    await expect(error).toBeVisible();
    await expect(error).toContainText(/verification ?window/i);
    await page.screenshot({ path: test.info().outputPath('v1-action-validation.png'), fullPage: true });

    // USD only (owner decision 9): the form now always sends USD with a claim, so a claim without its currency
    // can no longer be typed on screen; the server rule is proved through the API instead
    const leila = await apiLogin(REL_USERS.leila);
    const noCurrency = await command<{ code?: string }>(leila.token, `/v2/rcas/${caseId}/actions`, { title: `${PREFIX}no-currency-${suffix}`, claimedAvoidedLoss: '500' });
    expect([400, 422], JSON.stringify(noCurrency.body)).toContain(noCurrency.status);
    expect(JSON.stringify(noCurrency.body)).toMatch(/claimedCurrency|currency/i);
  });

  test('P1 (leila): the case survives a fresh login and matches the API', async ({ page }) => {
    const leila = await apiLogin(REL_USERS.leila);
    const found = await call<{ items: Array<{ id: string; title: string; status: string }> }>(leila.token, 'GET', `/v2/rcas?q=${encodeURIComponent(`${PREFIX}validation-${suffix}`)}`);
    expect(found.body.items).toHaveLength(1);
    expect(found.body.items[0].status).toBe('Draft');
    await uiLogin(page, REL_USERS.leila);
    await openCase(page, found.body.items[0].id);
    await expect(page.getByRole('combobox', { name: 'Investigation' })).toHaveAttribute('placeholder', `${PREFIX}validation-${suffix}`, { timeout: 30_000 }); // the band switcher names the open case
    await page.getByTestId('edit-definition').click();
    await expect(page.locator('#edit-description')).toHaveValue('Case opened to exercise the validation errors of the action form');
    // Edit problem is a sub page without the tabs: open the Actions tab by its address
    await openCase(page, found.body.items[0].id, 'actions');
    await expect(page.getByTestId('actions-card')).toContainText('No actions yet'); // the refused actions were never stored
    const actions = await call<unknown[]>(leila.token, 'GET', `/v2/rcas/${found.body.items[0].id}/actions`);
    expect(actions.body).toEqual([]);
  });
});
