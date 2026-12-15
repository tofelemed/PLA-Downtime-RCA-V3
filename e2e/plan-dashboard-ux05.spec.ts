import { test, expect, type Browser, type Page } from '@playwright/test';
import { authenticate } from './test-utils/api-helpers';
import { loginViaUI } from './test-utils/auth-helpers';
import { call, command } from './test-utils/downtime-world';
import { pickReasonCode } from './personas/support/event-hub-ui';
import { ensureApprover, reconciliation, saveLines, seedDashboardWorld, type DashboardWorld } from './test-utils/dashboard-world';

/**
 * Plan 3.5 exit tests — UX05 engineer and manager journeys on the v2 Plan Dashboard, T36 (separation of
 * duties) and T33 (atomic save) in the UI, RUN_CHANGED rebase, waterfall closure, no writes on open.
 * The page is always on (feature flags removed, P6 6.7a). Users: the demo
 * users engineer@acme.com (production engineer) and manager@acme.com (manager approver), plus a second
 * manager approver `e2e-pd-approver@acme.com` registered once by the manager. Data: a new "E2E PD …"
 * unit, product, reason code and plan per run (dashboard-world.ts), one operational day three days ago.
 */
const ENGINEER = { email: 'engineer@acme.com', password: 'demo123' };
const MANAGER = { email: 'manager@acme.com', password: 'demo123' };
const APPROVER = { email: 'e2e-pd-approver@acme.com', password: 'E2e-approver-1!' };

let manager = '';
let world: DashboardWorld;

test.describe.configure({ mode: 'serial', timeout: 120_000 });

/** The period's marker in the Period accounting register (`data-period-id` on its date cell) and its whole table row. */
const marker = (page: Page, periodId: string) => page.locator(`[data-testid="register-row"][data-period-id="${periodId}"]`);
const row = (page: Page, periodId: string) => page.locator('tr', { has: marker(page, periodId) });

/** The plan's periods (`/plans/:planId` opens Period accounting filtered to the plan); a period opens on its own page. */
async function openGrid(page: Page): Promise<void> {
  await page.goto(`/plans/${world.planId}`);
  await expect(page.getByTestId('period-register-card')).toBeVisible({ timeout: 60_000 });
}
type StatementKey = 'unaccounted' | 'grossAttributed';
/** A row of the period's loss accounting statement (`data-value` = the server's decimal string). */
const statementRow = (page: Page, key: StatementKey) =>
  page.getByTestId('reconciliation-summary').locator(`[data-testid="statement-row"][data-key="${key}"]`);

/** The statement figure as a number, polled until it equals `expected` (the server may send e.g. "10.000000"). */
async function expectStatement(page: Page, key: StatementKey, expected: number): Promise<void> {
  await expect(statementRow(page, key)).toBeVisible({ timeout: 60_000 });
  await expect.poll(async () => Number(await statementRow(page, key).getAttribute('data-value')), { timeout: 30_000 }).toBe(expected);
}

/** The period page's tabs (owner P02 D2): the statement, loss lines and workflow live on Accounting. */
type PeriodTab = 'Accounting' | 'Actuals & quality' | 'History';

async function openTab(page: Page, tab: PeriodTab): Promise<void> {
  const link = page.getByRole('navigation', { name: 'Period sections' }).getByRole('link', { name: tab, exact: true });
  await link.click();
  await expect(link).toHaveAttribute('aria-current', 'page');
  await expect(page.getByTestId('period-section-heading')).toHaveText(tab);
}

/** The Accounting result card's view (Statement by default; the waterfall draws only in its own view). */
async function showResult(page: Page, view: 'Statement' | 'Waterfall'): Promise<void> {
  await page.getByTestId('statement-mode').getByRole('radio', { name: view, exact: true }).click();
  await expect(page.getByTestId('reconciliation-summary')).toHaveAttribute('data-mode', view.toLowerCase());
}

interface WaterfallRead {
  closes: boolean;
  bars: Array<{ key: string; delta: string | null; end: string }>;
}

/** The period's waterfall as the server sends it (the card draws the chart only: no bar table, owner P02 D4). */
async function waterfallOf(token: string, periodId: string, ledger: 'plan' | 'capacity'): Promise<WaterfallRead> {
  const read = await call<WaterfallRead>(token, 'GET', `/v2/reports/waterfall?periodIds=${periodId}&ledger=${ledger}&view=current`);
  expect(read.status).toBe(200);
  return read.body;
}

async function openPeriod(page: Page, periodId: string): Promise<void> {
  await page.goto(`/plans/${world.planId}/periods/${periodId}`);
  // first visit compiles the lazy page chunk on the dev server
  await expect(page.getByTestId('plan-dashboard-v2')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId('period-detail')).toHaveAttribute('data-lifecycle', /.+/, { timeout: 60_000 });
}

async function asUser(browser: Browser, user: { email: string; password: string }): Promise<Page> {
  const context = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  await loginViaUI(page, user.email, user.password);
  return page;
}

test.describe('Plan Dashboard — UX05 period accounting journeys (plan 3.5)', () => {
  test.beforeAll(async () => {
    test.setTimeout(240_000);
    const session = await authenticate(MANAGER.email, MANAGER.password);
    manager = session.accessToken;
    const user = session.user as { tenantId: string; organizationId: string };
    world = await seedDashboardWorld(manager, user.tenantId);
    const engineer = (await authenticate(ENGINEER.email, ENGINEER.password)).accessToken;
    await saveLines(engineer, world.periods.a, world.reasonCodeId, ['50']);
    await ensureApprover(manager, user.tenantId, user.organizationId, APPROVER.email, APPROVER.password);
  });

  test('UX05 engineer: opens the period without writes, sees T15, links a 10 t line to the stop, closes the residual and submits', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 }); // tablet (UX07)
    await loginViaUI(page, ENGINEER.email, ENGINEER.password);
    const writes: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes('/api/') && request.method() !== 'GET') writes.push(`${request.method()} ${request.url()}`);
    });
    await openGrid(page);
    await expect(row(page, world.periods.a)).toContainText('Unaccounted', { timeout: 60_000 }); // the Unaccounted state badge
    await expect(row(page, world.periods.a).getByTestId('register-gap')).toContainText('150');
    await row(page, world.periods.a).click();
    await expect(page.getByTestId('period-detail')).toHaveAttribute('data-lifecycle', /.+/, { timeout: 60_000 });
    await expectStatement(page, 'unaccounted', 10);
    await expect(statementRow(page, 'unaccounted')).toContainText('10');
    await expect(statementRow(page, 'grossAttributed')).toContainText('140');
    await showResult(page, 'Waterfall');
    await expect(page.getByTestId('waterfall')).toHaveAttribute('data-closes', 'true');
    await expect(page.getByTestId('waterfall-chart')).toContainText('to Actual good production (570'); // the chart's text alternative
    await expect(page.getByTestId('waterfall')).not.toContainText('MT');
    const plan = await waterfallOf(manager, world.periods.a, 'plan');
    expect(plan.bars.at(-1)?.end).toBe('570');
    expect(plan.bars.find((bar) => bar.key === 'unaccounted')?.delta).toBe('-10');
    await openTab(page, 'Actuals & quality');
    await expect(page.getByTestId('provenance-slice')).toContainText('Coverage');
    expect(writes).toEqual([]); // KPI03: opening the dashboard writes nothing

    await openTab(page, 'Accounting');
    await page.getByTestId('periodLedger').selectOption('capacity');
    await expect(page).toHaveURL(/ledger=capacity/);
    await expect(page.getByTestId('waterfall-chart')).toContainText('from Sustained capacity');
    await expect(page.getByTestId('waterfall')).toHaveAttribute('data-closes', 'true');
    expect((await waterfallOf(manager, world.periods.a, 'capacity')).closes).toBe(true);
    await page.getByTestId('periodLedger').selectOption('plan');
    await expect(page.getByTestId('waterfall-chart')).toContainText('to Actual good production (570');

    await page.getByTestId('add-manual-line').click();
    await page.selectOption('#manualKind', 'quality'); // restart scrap after the stop: the stop's 90 t downtime loss is already claimed (SME R10)
    await page.fill('#manualQuantity', '10');
    await page.locator(`[data-testid="evidence-event"][data-event-id="${world.stops.a}"]`).click();
    await page.getByTestId('manual-line-add').click();
    await page.getByTestId('save-lines').click();
    await expect(page.getByTestId('loss-line-editor')).toHaveAttribute('data-dirty', 'false');
    await showResult(page, 'Statement');
    await expectStatement(page, 'unaccounted', 0);
    await page.getByTestId('wf-submit').click(); // the workflow actions sit in the page header (owner P02 D3)
    await expect(page.getByTestId('period-detail')).toHaveAttribute('data-lifecycle', 'in_review');
    await page.screenshot({ path: test.info().outputPath('plan-dashboard-engineer.png') });
    await openGrid(page);
    await expect(row(page, world.periods.a)).toContainText('Balanced', { timeout: 60_000 });
    await expect(row(page, world.periods.a)).toContainText('In review');
  });

  test('UX05 manager: a different user approves the snapshot and exports it; the download hash is shown', async ({ page }) => {
    await loginViaUI(page, MANAGER.email, MANAGER.password);
    await openPeriod(page, world.periods.a);
    await expect(page.getByTestId('period-detail')).toHaveAttribute('data-lifecycle', 'in_review');
    await expect(page.getByTestId('approve-gate')).toHaveAttribute('data-code', ''); // nothing refuses this approver
    await expect(page.getByTestId('wf-approve')).toBeEnabled();
    await page.getByTestId('wf-approve').click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Approve revision' }).click();
    await expect(page.getByTestId('period-detail')).toHaveAttribute('data-lifecycle', 'approved');
    await openTab(page, 'History');
    await expect(page.getByTestId('revision-history').locator('[data-action="approve"]')).toBeVisible();
    await page.getByTestId('period-more').click(); // the export is in the header's More menu (owner P02 D5)
    await page.getByTestId('export-start').click();
    await expect(page.getByTestId('export-job')).toHaveAttribute('data-state', 'completed', { timeout: 60_000 });
    await expect(page.getByTestId('export-hash')).toHaveText(/SHA-256 [0-9a-f]{64}/);
    const download = page.waitForEvent('download');
    await page.getByTestId('export-download').click();
    expect((await download).suggestedFilename()).toMatch(/^traverse-forge-loss-lines-.+\.csv$/); // product renamed "Traverse Forge"
    await openGrid(page);
    await expect(row(page, world.periods.a)).toContainText('Approved', { timeout: 60_000 });
  });

  test('T36: the submitter cannot approve (SEPARATION_OF_DUTIES); another manager approver can', async ({ browser }) => {
    await saveLines(manager, world.periods.b, world.reasonCodeId, ['60']);
    const submitter = await asUser(browser, MANAGER);
    await openPeriod(submitter, world.periods.b);
    await expectStatement(submitter, 'unaccounted', 0);
    await submitter.getByTestId('wf-submit').click();
    await expect(submitter.getByTestId('period-detail')).toHaveAttribute('data-lifecycle', 'in_review');
    await expect(submitter.getByTestId('wf-approve')).toBeDisabled();
    await expect(submitter.getByTestId('approve-gate')).toHaveAttribute('data-code', 'SEPARATION_OF_DUTIES');
    const view = await call<{ revision: { submittedHash: string } }>(manager, 'GET', `/v2/production-periods/${world.periods.b}/reconciliation`);
    const refused = await command<{ code: string }>(manager, `/v2/production-periods/${world.periods.b}/approve`, { revision: 1, submittedHash: view.body.revision.submittedHash });
    expect([refused.status, refused.body.code]).toEqual([403, 'SEPARATION_OF_DUTIES']);

    const approver = await asUser(browser, APPROVER);
    await openPeriod(approver, world.periods.b);
    await approver.getByTestId('wf-approve').click();
    await approver.getByRole('alertdialog').getByRole('button', { name: 'Approve revision' }).click();
    await expect(approver.getByTestId('period-detail')).toHaveAttribute('data-lifecycle', 'approved');
  });

  test('T33: a failed save shows the error and changes nothing; RUN_CHANGED shows the diff and rebases', async ({ page }) => {
    // no realtime in this session: the editor keeps the run it read, as a user whose notice is late would
    await page.routeWebSocket(/socket\.io/, () => undefined);
    await page.route(/socket\.io/, (route) => route.abort());
    await loginViaUI(page, ENGINEER.email, ENGINEER.password);
    await openGrid(page);
    await expect(marker(page, world.periods.c)).toBeVisible({ timeout: 60_000 }); // the register lists no attributed figure (P02 D8)
    await openPeriod(page, world.periods.c);
    await page.getByTestId('add-manual-line').click();
    await page.fill('#manualQuantity', '20');
    await page.locator('#manualNoEvent').click();
    await pickReasonCode(page.locator('#manualReason'), world.reasonCodeId, world.suffix);
    await page.selectOption('#manualEvidenceType', 'log'); // SME R11: a stop without an event cites its log
    await page.fill('#manualEvidenceRef', 'shift log line 14');
    await page.getByTestId('manual-line-add').click();
    const failure = { code: 'INTERNAL_ERROR', message: 'injected failure', correlationId: 'e2e', retryable: false };
    await page.route('**/draft-lines', (route) => route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify(failure) }));
    await page.getByTestId('save-lines').click();
    await expect(page.getByTestId('workflow-problem')).toHaveAttribute('data-code', 'INTERNAL_ERROR');
    await expect(page.getByTestId('loss-line-editor')).toHaveAttribute('data-dirty', 'true');
    expect((await reconciliation(manager, world.periods.c)).candidates).toHaveLength(0);
    const saved = await call<{ lines: unknown[] }>(manager, 'GET', `/v2/production-periods/${world.periods.c}/reconciliation`);
    expect(saved.body.lines).toEqual([]); // nothing applied partially
    await expectStatement(page, 'grossAttributed', 0);
    await page.unroute('**/draft-lines');

    // another session changes an input and recomputes: the run the editor read is no longer current
    const start = world.dayStart + 18 * 3_600_000;
    await command(manager, '/v2/production-events', {
      unitId: world.unitId,
      startTime: new Date(start).toISOString(),
      endTime: new Date(start + 3_600_000).toISOString(),
      physicalType: 'downtime',
      scheduleClass: 'unplanned',
    });
    await command(manager, `/v2/production-periods/${world.periods.c}/recompute`, { reason: 'e2e: late stop' });
    await expect.poll(async () => (await reconciliation(manager, world.periods.c)).candidates.length, { timeout: 60_000 }).toBe(1);
    await page.getByTestId('save-lines').click();
    await expect(page.getByTestId('conflict-dialog')).toHaveAttribute('data-code', 'RUN_CHANGED');
    await expect(page.getByTestId('candidate-diff')).toContainText('new automatic candidate');
    await page.getByTestId('rebase').click();
    await expect(page.getByTestId('candidate-decision')).toHaveCount(1); // one automatic candidate row (its inline decision)
    await page.getByTestId('save-lines').click();
    await expectStatement(page, 'grossAttributed', 110);
    await expect(page.getByTestId('loss-line-editor')).toHaveAttribute('data-dirty', 'false');
  });
});
