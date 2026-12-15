import { test, expect } from '@playwright/test';
import { openPeriodSection } from '../test-utils/period-sections';
import type { MonthCloseView } from '../../src/api/v2/types/month-close';
import type { PeriodSlaDetailView, QueueItemView } from '../../src/api/v2/types/period-sla';
import type { ChangeProposalView } from '../../src/api/v2/types/reconciliation';
import { apiLogin, call, command, PLANTS, selectPlant, signIn, signOut } from './support/admin-helpers';
import {
  ACCOUNTING_USERS, approveOtherShifts, openAccountingPeriod, readDay, readReconciliation,
  reviseThroughUi, seedAccountingWorld, type AccountingWorld,
} from './support/hdpe-accounting-world';

let world: AccountingWorld;
test.describe.configure({ mode: 'serial', timeout: 180_000 });
test.beforeAll(async () => {
  test.setTimeout(360_000);
  world = await seedAccountingWorld();
});

test('accountant queue agrees with the server and opens the selected period', async ({ page }) => {
  await signIn(page, ACCOUNTING_USERS.accountant);
  const response = page.waitForResponse((r) => r.url().includes('/v2/reconciliation-queue?') && r.status() === 200);
  // owner 13 Dec 2026: an approver opens My work on To approve; Periods is its own tab
  await page.goto('/my-queue?tab=periods');
  const list = await (await response).json() as { items: QueueItemView[] };
  await expect(page.getByTestId('my-queue')).toBeVisible();
  expect(list.items.length).toBeGreaterThan(0);
  await expect(page.getByTestId('queue-row')).toHaveCount(list.items.length);
  const selected = list.items.find((item) => item.planId !== null);
  expect(selected, 'a queued plan period is available').toBeDefined();
  const row = page.getByRole('row').filter({ has: page.locator(`[data-testid="queue-row"][data-period-id="${selected!.periodId}"]`) });
  await expect(row.getByTestId('queue-task')).toHaveAttribute('data-task', selected!.task);
  await row.click();
  // owner P02 D2 (13 Dec 2026): Review & close was folded into Accounting, so a period row lands on Accounting
  await expect(page).toHaveURL(new RegExp(`/plans/${selected!.planId}/periods/${selected!.periodId}$`));
  await expect(page.getByTestId('period-detail')).toBeVisible();
  await openPeriodSection(page, 'Accounting');
  // the deadline the queue sorts by is the Close checks' deadline row (the former SLA card)
  await expect(page.getByTestId('close-checks')).toBeVisible();
  await expect(page.getByTestId('close-check-deadline')).toBeVisible();
  const read = await readReconciliation(world.accountant.token, selected!.periodId);
  await expect(page.getByTestId('period-detail')).toHaveAttribute('data-lifecycle', read.revision.lifecycle);
});

test('a data hold pauses and resumes the dedicated period, then submission refuses self approval', async ({ page }) => {
  await signIn(page, ACCOUNTING_USERS.author);
  await openAccountingPeriod(page, world);
  await expect(page.getByTestId('close-check-day')).toContainText('Shifts in progress');
  await expect(page.getByTestId('day-certify')).toHaveCount(0);
  // owner P02 D3: "Pause for late data…" is in the header's More menu
  await page.getByTestId('period-more').click();
  await page.getByTestId('hold-open').click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog.getByRole('button', { name: 'Start waiting', exact: true })).toBeDisabled();
  await page.getByTestId('hold-kind-lab').check();
  const reason = `Demo: laboratory certificate UI ${world.fixture.suffix}`;
  await page.getByTestId('hold-text').fill(reason);
  await dialog.getByRole('button', { name: 'Start waiting', exact: true }).click();
  await expect(page.getByTestId('sla-hold')).toContainText(reason);
  const path = `/v2/production-periods/${world.fixture.periods.a}/sla`;
  const held = await call<PeriodSlaDetailView>(world.author.token, 'GET', path);
  expect(held.status).toBe(200);
  expect(held.body.sla).toMatchObject({ onHold: true, stage: 'waiting_for_data' });
  await page.getByTestId('period-more').click();
  await page.getByTestId('hold-release').click();
  await page.getByTestId('hold-text').fill('Demo: approved laboratory result received');
  await dialog.getByRole('button', { name: 'Release the hold', exact: true }).click();
  await expect(page.getByTestId('sla-hold')).toHaveCount(0);
  await page.getByTestId('period-more').click();
  await expect(page.getByTestId('hold-open')).toBeVisible();
  await page.keyboard.press('Escape');
  const released = await call<PeriodSlaDetailView>(world.author.token, 'GET', path);
  expect(released.body.sla.onHold).toBe(false);
  expect(released.body.holds.find((hold) => hold.reason === reason)).toMatchObject({ endNote: 'Demo: approved laboratory result received' });
  expect(released.body.holds.find((hold) => hold.reason === reason)?.endedAt).toBeTruthy();
  await page.getByTestId('wf-submit').click();
  await expect(page.getByTestId('period-detail')).toHaveAttribute('data-lifecycle', 'in_review');
  await expect(page.getByTestId('wf-approve')).toBeDisabled();
  await expect(page.getByTestId('approve-gate')).toHaveAttribute('data-code', 'SEPARATION_OF_DUTIES');
  const submitted = await readReconciliation(world.author.token, world.fixture.periods.a);
  const denied = await command<{ code: string }>(world.author.token, `/v2/production-periods/${world.fixture.periods.a}/approve`, {
    revision: submitted.revision.revision, submittedHash: submitted.revision.submittedHash,
  });
  expect(denied.status).toBe(403);
  expect(denied.body.code).toBe('SEPARATION_OF_DUTIES');
});

test('workflow and revision filters query the server; a different manager approves through the UI', async ({ page }) => {
  await signIn(page, ACCOUNTING_USERS.checker);
  // owner P02 D8: a plan's address opens Period accounting's register filtered to the plan (filters top right)
  await page.goto(`/plans/${world.fixture.planId}`);
  await expect(page.getByTestId('register-plan-chip')).toBeVisible();
  await expect(page.getByTestId('period-register-card')).toBeVisible();
  const filtered = page.waitForRequest((r) => r.url().includes('/v2/period-summaries?') && r.url().includes('in_review'));
  await page.getByTestId('register-state').selectOption('in_review');
  await filtered;
  await expect(page.getByTestId('register-row')).toHaveCount(1);
  const approved = page.waitForRequest((r) => r.url().includes('/v2/period-summaries?') && new URL(r.url()).searchParams.get('view') === 'approved');
  await page.getByTestId('register-view').selectOption('approved');
  await approved;
  await expect(page.getByTestId('register-row')).toHaveCount(0);
  await page.getByTestId('register-view').selectOption('current');
  const marker = page.locator(`[data-testid="register-row"][data-period-id="${world.fixture.periods.a}"]`);
  await expect(marker).toBeVisible();
  await marker.click();
  await openPeriodSection(page, 'Accounting');
  await expect(page.getByTestId('wf-approve')).toBeEnabled();
  await page.getByTestId('wf-approve').click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Approve revision' }).click();
  await expect(page.getByTestId('period-detail')).toHaveAttribute('data-lifecycle', 'approved');
  const saved = await readReconciliation(world.checker.token, world.fixture.periods.a);
  expect(saved.revision).toMatchObject({ lifecycle: 'approved', submittedBy: world.author.user.id, approvedBy: world.checker.user.id });
  await page.reload();
  await expect(page.getByTestId('period-detail')).toHaveAttribute('data-lifecycle', 'approved');
});

test('day certification enforces independence, and a UI revision reopens the certified day', async ({ page }) => {
  await approveOtherShifts(world);
  expect((await readDay(world)).state).toBe('ready');
  await signIn(page, ACCOUNTING_USERS.author);
  await openAccountingPeriod(page, world);
  await expect(page.getByTestId('close-check-day')).toContainText('Ready to certify');
  await expect(page.getByTestId('day-certify')).toBeDisabled();
  // owner 13 Dec 2026: why a button is closed is its hover / accessible description
  await expect(page.getByTestId('day-certify')).toHaveAccessibleDescription('You submitted a period of this day: another manager certifies it.');
  const own = await command<{ code: string }>(world.author.token, `/v2/production-days/${world.fixture.unitId}/${world.localDate}/certify`, {});
  expect(own.status).toBe(403);
  expect(own.body.code).toBe('SEPARATION_OF_DUTIES');
  await signOut(page);
  await signIn(page, ACCOUNTING_USERS.checker);
  await openAccountingPeriod(page, world);
  await page.getByTestId('day-certify').click();
  await expect(page.getByTestId('day-certify-summary')).toBeVisible();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Certify the day', exact: true }).click();
  await expect(page.getByTestId('close-check-day')).toContainText('Day certified');
  const certified = await readDay(world);
  expect(certified.certification?.certifiedBy).toBe(world.checker.user.id);
  expect(certified.periods).toHaveLength(3);
  expect(await reviseThroughUi(page, 'Demo: investigate a corrected scale record on the disposable test period')).toBe(201);
  await expect(page.getByTestId('period-detail')).toHaveAttribute('data-lifecycle', 'draft');
  await expect(page.getByTestId('close-check-day')).toContainText('Shifts in progress');
  await expect(page.getByTestId('day-reopened')).toBeVisible();
  const reopened = await readDay(world);
  expect(reopened.certification).toMatchObject({ state: 'reopened', reopenedBy: world.checker.user.id });
});

test('month navigation shows blocked current prerequisites and server-defined month boundaries', async ({ page }) => {
  const current = await call<MonthCloseView>(world.author.token, 'GET', '/v2/month-closes/current');
  expect(current.status).toBe(200);
  expect(current.body.state).toBe('open');
  expect(current.body.prerequisites.met).toBe(false);
  await signIn(page, ACCOUNTING_USERS.author);
  await page.goto('/month-close');
  // page 37: the sections are links in a navigation; the current one has aria-current="page" (shown once the month is read)
  await expect(page.getByRole('navigation', { name: 'Month close sections' }).getByRole('link', { name: 'Overview', exact: true })).toHaveAttribute('aria-current', 'page', { timeout: 60_000 });
  await expect(page.getByTestId('close-prerequisites')).toHaveAttribute('data-met', 'false');
  await expect(page.getByTestId('step-close-quantities')).toBeDisabled();
  // page 37: why Close quantities is disabled is its accessible description ("The month ends …" or the blocking prerequisites)
  await expect(page.getByTestId('step-close-quantities')).toHaveAccessibleDescription(/\S/);
  await page.getByTestId('close-month').selectOption(current.body.previousMonthKey);
  await expect(page).toHaveURL(new RegExp(`month=${current.body.previousMonthKey}`));
  const previous = await call<MonthCloseView>(world.author.token, 'GET', `/v2/month-closes/${current.body.previousMonthKey}`);
  expect(previous.status).toBe(200);
  await expect(page.getByTestId('month-label')).toHaveAttribute('data-month', previous.body.monthKey); // page 37: the month is a select
  expect(previous.body.endDate).toBe(current.body.firstDate);
  await page.getByTestId('close-month').selectOption(current.body.monthKey);
  // the current month's view is read again (its prerequisites are computed on read: slow on the demo plant)
  await expect(page.getByTestId('month-label')).toHaveAttribute('data-month', current.body.monthKey, { timeout: 60_000 });
  await expect(page.getByTestId('close-prerequisites')).toHaveAttribute('data-met', 'false');
  await page.getByTestId('close-count-periods').click(); // redesign: verify on run (owner decision 1: the whole card opens its tab)
  await expect(page.getByRole('navigation', { name: 'Month close sections' }).getByRole('link', { name: 'Periods', exact: true })).toHaveAttribute('aria-current', 'page');
  expect(new URL(page.url()).searchParams.get('month')).toBe(current.body.monthKey);
  await expect(page.getByTestId('pending-periods')).toBeVisible();
});

test('an open month offers no proposed correction (QA re-test) and the server refuses one without storing it', async ({ page }) => {
  const periodId = world.fixture.periods.b;
  const path = `/v2/production-periods/${periodId}/change-proposals`;
  const before = await call<{ items: ChangeProposalView[] }>(world.accountant.token, 'GET', path);
  expect(before.status).toBe(200);
  await signIn(page, ACCOUNTING_USERS.accountant);
  await openAccountingPeriod(page, world, periodId);
  // an open month: the More menu offers no "Propose a correction…"; History says to reopen for revision
  await page.getByTestId('period-more').click();
  await expect(page.getByTestId('export-start')).toBeVisible();
  await expect(page.getByTestId('propose-correction')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await openPeriodSection(page, 'History');
  // owner P02: on an open month History's "Propose a correction…" stays, closed, and says why on hover
  await expect(page.getByTestId('propose-correction')).toBeDisabled();
  await expect(page.getByTestId('correction-direct')).toContainText('Reopen for revision');
  const view = await readReconciliation(world.accountant.token, periodId);
  const refused = await command<{ code: string }>(world.accountant.token, '/v2/period-change-proposals', {
    periodId, approvedRevision: view.publishedRevision, reason: 'Demo: open-month correction must use the normal revision workflow',
    evidenceType: 'log', evidenceRef: `DEMO-API-OPEN-${world.fixture.suffix}`,
  });
  expect(refused.status).toBe(409);
  expect(refused.body.code).toBe('MONTH_OPEN');
  const after = await call<{ items: ChangeProposalView[] }>(world.accountant.token, 'GET', path);
  expect(after.status).toBe(200);
  expect(after.body.items.map((item) => item.id)).toEqual(before.body.items.map((item) => item.id));
  expect((await readReconciliation(world.accountant.token, periodId)).revision.lifecycle).toBe('approved');
});

test('a viewer reads the accounting data but has no hold, submit, approve, revise or correction controls', async ({ page }) => {
  await signIn(page, ACCOUNTING_USERS.viewer);
  await selectPlant(page, PLANTS.demo);
  await openAccountingPeriod(page, world);
  await page.getByTestId('period-more').click();
  await expect(page.getByTestId('export-start')).toBeVisible();
  for (const id of ['hold-open', 'hold-release', 'wf-cancel', 'propose-correction', 'wf-submit', 'wf-approve', 'wf-revise', 'day-certify']) {
    await expect(page.getByTestId(id)).toHaveCount(0);
  }
  await page.keyboard.press('Escape');
  await openPeriodSection(page, 'History');
  await expect(page.getByTestId('propose-correction')).toHaveCount(0);
  const viewer = await apiLogin(ACCOUNTING_USERS.viewer);
  const view = await readReconciliation(viewer.token, world.fixture.periods.a, PLANTS.demo.id);
  const denied = await command<{ code: string }>(viewer.token, `/v2/production-periods/${world.fixture.periods.a}/submit`, {
    revision: view.revision.revision, runId: view.baseRunId, contentHash: view.contentHash,
  }, { 'X-Tenant-Id': PLANTS.demo.id });
  expect(denied.status).toBe(403);
  expect(denied.body.code).toBe('FORBIDDEN_ROLE');
});
