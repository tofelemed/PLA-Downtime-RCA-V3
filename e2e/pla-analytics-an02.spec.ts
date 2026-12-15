import { test, expect, type Page, type Request } from '@playwright/test';
import { authenticate } from './test-utils/api-helpers';
import { loginViaUI } from './test-utils/auth-helpers';
import { call } from './test-utils/downtime-world';
import { scopeUrl, seedPlaWorld, type PlaWorld } from './test-utils/pla-world';

/**
 * Plan 3.6 exit tests — AN02 PLA views, AN03 reports and exports, T24 shared snapshot and T41 null OEE on
 * the v2 PLA Analytics, Reports and Dashboard (always on since the feature flags were removed, P6 6.7a). Data: the 3.5 "E2E PD …" world (one operational day three days ago, shift
 * A approved) and an "E2E PLA T41 …" unit whose calendar excludes that day (pla-world.ts).
 */
const MANAGER = { email: 'manager@acme.com', password: 'demo123' };
const ENGINEER = { email: 'engineer@acme.com', password: 'demo123' };

let manager = '';
let world: PlaWorld;

test.describe.configure({ mode: 'serial', timeout: 180_000 });

const reportRequest = (page: Page, kind: string, check: (url: URL) => boolean = () => true) =>
  page.waitForRequest((request: Request) => {
    const url = new URL(request.url());
    return url.pathname.endsWith(`/v2/reports/${kind}`) && check(url);
  });

async function openAnalytics(page: Page, url: string): Promise<void> {
  await page.goto(url);
  // first visit compiles the lazy page chunk on the dev server
  await expect(page.getByTestId('pla-analytics-v2')).toBeVisible({ timeout: 60_000 });
}

function trackWrites(page: Page): string[] {
  const writes: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/api/') && request.method() !== 'GET') writes.push(`${request.method()} ${request.url()}`);
  });
  return writes;
}

/** The JSON body of the next report response of `kind` (the server's snapshot the page draws). */
const reportResponse = async (page: Page, kind: string, check: (url: URL) => boolean = () => true) => {
  const response = await page.waitForResponse((r) => {
    const url = new URL(r.url());
    return url.pathname.endsWith(`/v2/reports/${kind}`) && r.request().method() === 'GET' && check(url);
  });
  return (await response.json()) as { isProvisional?: boolean; data: { calculationRunIds: string[] } };
};

/** A PLA page from the main menu (owner 13 Dec 2026: each page is a menu entry, no tab row); the link keeps the scope (window, units, ledger). */
async function plaPage(page: Page, label: string): Promise<void> {
  const link = page.getByRole('navigation', { name: 'Main menu' }).getByRole('link', { name: label, exact: true });
  await link.click();
  await expect(link).toHaveAttribute('aria-current', 'page');
}

/** A view of the page's row of views (e.g. "Loss breakdown views" › "Repeat causes"). */
async function plaView(page: Page, row: string, label: string): Promise<void> {
  const link = page.getByRole('navigation', { name: row }).getByRole('link', { name: label, exact: true });
  await link.click();
  await expect(link).toHaveAttribute('aria-current', 'page');
}

const decimalSum = (values: string[]) => values.reduce((acc, v) => acc + Math.round(Number(v) * 1e6), 0) / 1e6;

test.describe('PLA Analytics and Reports — AN02 / AN03 on server snapshots (plan 3.6)', () => {
  test.beforeAll(async () => {
    test.setTimeout(300_000);
    const session = await authenticate(MANAGER.email, MANAGER.password);
    manager = session.accessToken;
    const tenantId = (session.user as { tenantId: string }).tenantId;
    const engineer = (await authenticate(ENGINEER.email, ENGINEER.password)).accessToken;
    world = await seedPlaWorld(manager, engineer, tenantId);
  });

  test('AN02 + T24: waterfall closes on both ledgers, header / chart / loss tree share the scope, no writes on open', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 }); // tablet (UX07)
    await loginViaUI(page, MANAGER.email, MANAGER.password);
    const writes = trackWrites(page);
    const unit = world.dashboard.unitId;
    const planWaterfall = reportResponse(page, 'scope-waterfall', (url) => url.searchParams.get('ledger') !== 'capacity' && url.searchParams.getAll('unitIds').includes(unit));
    await openAnalytics(page, scopeUrl('/pla-analytics', [unit], world.day));
    const planSnapshot = await planWaterfall;
    const runIds = [...planSnapshot.data.calculationRunIds].sort();
    const waterfall = page.getByTestId('waterfall');
    await expect(waterfall).toHaveAttribute('data-closes', 'true', { timeout: 60_000 });
    await expect(waterfall).toHaveAttribute('data-opening', '2160');
    await expect(waterfall).toHaveAttribute('data-closing', '1710');
    await expect(page.locator('[data-testid="waterfall-bar"][data-key="unaccounted"]')).toHaveAttribute('data-delta', '-210');
    // T24: one run per shift (the run-ids badge left the page, redesign D10)
    expect(runIds.join()).toMatch(/^[0-9a-f-]{36}(,[0-9a-f-]{36}){2}$/);
    await page.getByTestId('pla-waterfall').getByRole('button', { name: /^About this card/ }).click();
    // owner P01 D4: the "?" is the formula only; the runs and policy left the card (the runs are checked on the responses)
    await expect(page.getByRole('dialog', { name: 'About the waterfall' })).toBeVisible();
    await expect(page.getByRole('dialog')).not.toContainText('calculation run');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    // provisional scope (shifts B and C in draft): the card says so; the period-summary export moved to Reports › Management
    expect(planSnapshot.isProvisional).toBe(true);
    await expect(page.getByTestId('pla-waterfall')).toContainText('Provisional');

    const capacityRequest = reportRequest(page, 'scope-waterfall', (url) => url.searchParams.get('ledger') === 'capacity' && url.searchParams.getAll('unitIds').includes(unit));
    await page.getByTestId('ledger-capacity').click();
    await capacityRequest;
    await expect(waterfall).toHaveAttribute('data-ledger', 'capacity');
    await expect(waterfall).toHaveAttribute('data-closes', 'true');
    const lossDeltas = await page.locator('[data-testid="waterfall-bar"]').evaluateAll((rows) =>
      rows.filter((row) => ['schedule_exclusion', 'availability', 'performance', 'quality'].includes(row.getAttribute('data-key') ?? '')).map((row) => row.getAttribute('data-delta') ?? '0'),
    );

    const treeResponse = reportResponse(page, 'loss-tree', (url) => url.searchParams.get('ledger') === 'capacity' && url.searchParams.get('groupBy') === 'kind');
    await plaPage(page, 'Loss breakdown');
    await page.getByTestId('loss-group-by').selectOption('kind');
    expect([...(await treeResponse).data.calculationRunIds].sort()).toEqual(runIds); // T24: the loss tree reads the waterfall's runs
    await expect(page.getByTestId('loss-tree')).toHaveAttribute('data-group-by', 'kind');
    const total = await page.getByTestId('loss-total').getAttribute('data-amount');
    expect(Number(total)).toBeCloseTo(-decimalSum(lossDeltas), 6); // loss tree total = waterfall losses
    await expect(page.getByTestId('loss-group').last()).toHaveAttribute('data-cumulative', '1');
    expect(writes).toEqual([]); // KPI03: reading analytics writes nothing
    await page.screenshot({ path: test.info().outputPath('pla-waterfall-loss-tree.png') });
  });

  test('AN02: trend selector is a server groupBy; residual buckets add up; reconciliation status, quality, repeat causes, value, OEE', async ({ page }) => {
    await loginViaUI(page, MANAGER.email, MANAGER.password);
    const unit = world.dashboard.unitId;
    await openAnalytics(page, scopeUrl('/pla-analytics/trends', [unit], world.day));
    const trendViews = page.getByRole('navigation', { name: 'Trends views' }).getByRole('link');
    await expect(trendViews.first()).toBeVisible({ timeout: 60_000 });
    expect(await trendViews.count()).toBeLessThanOrEqual(5); // at most 5 views (UI guidelines §2)
    const shiftOee = reportRequest(page, 'oee', (url) => url.searchParams.get('groupBy') === 'shift');
    await page.getByTestId('trend-by').selectOption('shift');
    await shiftOee;
    await expect(page.getByTestId('oee-trend')).toHaveAttribute('data-group-by', 'shift');
    const shiftTrend = reportRequest(page, 'reconciliation-trend', (url) => url.searchParams.get('groupBy') === 'shift');
    await plaView(page, 'Trends views', 'Unaccounted over time'); // the trend grouping stays in the scope
    await shiftTrend;
    await expect(page.getByTestId('residual-bucket')).toHaveCount(3);
    const residuals = await page.getByTestId('residual-bucket').evaluateAll((rows) => rows.map((row) => row.getAttribute('data-unaccounted') ?? ''));
    expect(residuals).toEqual(['0', '60', '150']);
    await plaView(page, 'Trends views', 'OEE by unit');
    await expect(page.getByTestId('oee-by-unit').getByTestId('oee-group')).toContainText(world.dashboard.unitName);

    await plaPage(page, 'Reconciliation & data quality');
    const status = page.getByTestId('reconciliation-status');
    await expect(status.locator('[data-testid="workflow-count"][data-key="approved"]')).toHaveAttribute('data-count', '1');
    await expect(status.locator('[data-testid="workflow-count"][data-key="draft"]')).toHaveAttribute('data-count', '2');
    const overdueB = page.locator(`[data-testid="overdue-period"][data-period-id="${world.dashboard.periods.b}"]`);
    await expect(overdueB).toHaveAttribute('data-href', `/plans/${world.dashboard.planId}/periods/${world.dashboard.periods.b}`);
    // UX D-6: a count opens its periods (owner P01: the whole row)
    await status.locator('tr', { has: page.locator('[data-testid="workflow-count"][data-key="draft"]') }).click();
    await expect(page.getByTestId('pla-period-list').getByTestId('period-list-row')).toHaveCount(2);
    await page.getByTestId('period-list-back').click();
    await expect(page.getByTestId('reconciliation-status')).toBeVisible();

    await plaView(page, 'Reconciliation & data quality views', 'Actuals quality coverage');
    await expect(page.getByTestId('quality-coverage')).toHaveAttribute('data-slices', '3');
    await plaPage(page, 'Loss breakdown');
    await plaView(page, 'Loss breakdown views', 'Repeat causes');
    await expect(page.getByTestId('repeat-reasons').getByTestId('repeat-row').first()).toHaveAttribute('data-periods', '2');

    await plaView(page, 'Loss breakdown views', 'Top opportunities');
    await expect(page.getByTestId('opportunities')).toBeVisible();
    for (const section of await page.getByTestId('opportunity-currency').all()) {
      if ((await section.getAttribute('data-status')) === 'unvalued') await expect(section.getByTestId('loss-total')).toContainText('Not valued');
    }

    await plaPage(page, 'OEE');
    await expect(page.getByTestId('pla-oee-operational').getByRole('heading', { name: 'OEE · scheduled time', exact: true })).toBeVisible(); // each card names its basis (UI review 5.4)
    await expect(page.getByTestId('pla-oee-reconciled')).toContainText('Reconciled PLA OEE');
    await expect(page.getByTestId('oee-operational-oee').getByTestId('kpi-card-value')).toHaveText(/%|^—$/); // a KPI card: the value or "—", the reason on hover
  });

  test('T41: a unit with no scheduled time shows "Not available: no scheduled time", never 87 % or 100 %', async ({ page }) => {
    await loginViaUI(page, MANAGER.email, MANAGER.password);
    await openAnalytics(page, scopeUrl('/pla-analytics', [world.t41.unitId], world.day, '&tab=oee'));
    const card = page.getByTestId('pla-oee-operational');
    const tile = page.getByTestId('oee-operational-oee');
    await expect(tile.getByTestId('kpi-card-value')).toHaveText('—', { timeout: 60_000 });
    // owner 13 Dec 2026: the reason all four KPI cards share is the card's one "!"; each card's hover says "Not available"
    await expect(card.locator('[data-testid="oee-shared-reason"], [data-testid="card-notices"]')).toHaveAccessibleName(/no scheduled time/i);
    await expect(tile).toHaveAccessibleDescription(/^Not available/);
    const values = await card.getByTestId('kpi-card-value').allTextContents();
    expect(values).toEqual(Array(4).fill('—')); // OEE, A, P, Q: never 87 % / 100 %
    // one unit in scope: the tiles are its row, no unit table (page 5 ruling 8); no percentage anywhere on the card
    await expect(page.getByTestId('oee-operational-units')).toHaveCount(0);
    await expect(page.getByTestId('pla-oee-operational')).not.toContainText('%');
  });

  test('AN03 Reports: named units always sent, approved revisions, async CSV export carries scope, status and run ids', async ({ page }) => {
    await loginViaUI(page, MANAGER.email, MANAGER.password);
    const unit = world.dashboard.unitId;
    const firstOee = reportRequest(page, 'oee');
    await page.goto('/reports?view=production'); // page 40: Reports opens on Daily production; the OEE card is the "OEE and downtime" report
    await expect(page.getByTestId('reports-v2')).toBeVisible({ timeout: 60_000 });
    // "all units" is sent as the named list (§16.2) up to 100 units; a bigger plant (the demo plant
    // collects E2E units run after run) leaves the scope to the server rather than send a huge URL
    const sent = new URL((await firstOee).url()).searchParams.getAll('unitIds');
    const units = await call<{ items: unknown[]; nextCursor: string | null }>(manager, 'GET', '/v2/units?limit=100');
    if (units.body.nextCursor === null) expect(sent).toHaveLength(units.body.items.length);
    else expect(sent).toEqual([]);

    const scoped = reportRequest(page, 'oee', (url) => url.searchParams.getAll('unitIds').join() === unit && url.searchParams.get('approvedOnly') === 'true');
    await page.goto(scopeUrl('/reports', [unit], world.shiftA, '&approved=1&view=production'));
    await scoped;
    await expect(page.getByTestId('report-oee')).toHaveAttribute('data-unit-ids', unit);
    await expect(page.getByTestId('report-oee')).toHaveAttribute('data-run-ids', /^[0-9a-f-]{36}$/);
    await expect(page.getByTestId('report-oee-days').getByTestId('oee-group')).toHaveCount(1);
    // each report type is a sub page of Reports (owner 13 Dec 2026): Management › Exports, same scope
    await page.goto(scopeUrl('/reports/management', [unit], world.shiftA, '&approved=1&view=exports'));
    await expect(page.getByTestId('export-period-summary-start')).toBeEnabled({ timeout: 30_000 });
    await page.getByTestId('export-period-summary-start').click();
    await expect(page.getByTestId('export-period-summary-job')).toHaveAttribute('data-state', 'completed', { timeout: 60_000 });
    const download = page.waitForEvent('download');
    await page.getByTestId('export-period-summary-download').click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/^traverse-forge-period_summary-.+\.csv$/);
    const csv = await (await import('node:fs/promises')).readFile(await file.path(), 'utf8');
    expect(csv).toMatch(/status,approved/);
    expect(csv).toContain(unit);
    expect(csv).toContain('calculation_run_id');
  });

  test('Dashboard on v2: labelled OEE tiles and reconciliation counts from the server, no writes', async ({ page }) => {
    await loginViaUI(page, MANAGER.email, MANAGER.password);
    const writes = trackWrites(page);
    await page.goto('/dashboard');
    await expect(page.getByTestId('analytics-dashboard')).toBeVisible({ timeout: 60_000 });
    // the Overview's ten KPI cards (owner P01 D1): Operational OEE is one; the reconciled PLA OEE lives on the PLA OEE page
    const oee = page.getByTestId('overview-card-oee');
    await expect(oee).toContainText('Operational OEE');
    await expect(oee.getByTestId('kpi-card-value')).toHaveText(/%|^—$/, { timeout: 30_000 });
    // rendered once the reconciliation summary answers (a heavy read on the big demo plant)
    await expect(page.getByTestId('overview-card-overduePeriods').getByTestId('kpi-card-value')).toHaveText(/^\d[\d,]*$/, { timeout: 30_000 });
    expect(writes).toEqual([]);
  });
});
