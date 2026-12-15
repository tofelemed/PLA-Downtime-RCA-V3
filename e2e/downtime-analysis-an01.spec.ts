import { test, expect, type Page, type Response } from '@playwright/test';
import { authenticate } from './test-utils/api-helpers';
import { loginViaUI } from './test-utils/auth-helpers';
import { seedDowntimeWorld, type DowntimeWorld } from './test-utils/downtime-world';

/**
 * Plan 3.3 exit tests — AN01 and T24 on the Downtime analysis pages (always on since the feature flags were
 * removed, P6 6.7a). Since the redesign (pages 13–17) the figures sit on the sub-pages: the summary tiles on Overview,
 * the reason Pareto and Downtime by asset on Causes & Pareto, the trend and crew comparison on Trends & comparisons,
 * MTBF/MTTR on Reliability, the stop timeline on Stops & timeline.
 * Fixture (seeded through the API, see downtime-world.ts): one operational day with two overlapping
 * asset stops (60 min each, 30 min overlap → 90 min of unit downtime) coded Bearing / Seal under
 * Mechanical, a 30 min Electrical stop and a 15 min stop of unknown schedule class.
 */
const MANAGER = { email: 'manager@acme.com', password: 'demo123' };

interface ReportCall {
  url: URL;
  body: { data: { calculationRunIds: string[] } };
}

let manager = '';
let world: DowntimeWorld;

async function openPage(page: Page, reports: ReportCall[]): Promise<void> {
  page.on('response', async (response: Response) => {
    if (!response.url().includes('/v2/reports/') || response.status() !== 200) return;
    // The browser discards bodies of superseded loads (e.g. the re-render after a viewport resize);
    // reading one throws "No data found", so those calls are skipped instead of failing the test.
    const body = await response.json().catch(() => null);
    if (body) reports.push({ url: new URL(response.url()), body });
  });
  await loginViaUI(page, MANAGER.email, MANAGER.password);
  const params = new URLSearchParams({ from: world.from, to: world.to, window: 'E2E day', units: world.unitId });
  await page.goto(`/downtime?${params.toString()}`);
  // first visit compiles the lazy page chunk on the dev server
  await expect(page.getByTestId('downtime-analysis')).toBeVisible({ timeout: 60_000 });
}

/** A Downtime page entry of the main menu (the tab row left the pages); the link keeps the filters. */
const menuLink = (page: Page, label: string) => page.getByRole('navigation', { name: 'Main menu' }).getByRole('link', { name: label, exact: true });

/** Opens a Downtime page through its main-menu entry. */
async function downtimePage(page: Page, label: string): Promise<void> {
  const link = menuLink(page, label);
  await link.click();
  await expect(link).toHaveAttribute('aria-current', 'page');
}

/** A view of the page's row of views (e.g. "Causes & Pareto views" › "Assets"). */
async function downtimeView(page: Page, row: string, label: string): Promise<void> {
  const link = page.getByRole('navigation', { name: row }).getByRole('link', { name: label, exact: true });
  await link.click();
  await expect(link).toHaveAttribute('aria-current', 'page');
}

const tile = (page: Page, metric: string) => page.getByTestId('kpi-summary').getByTestId(`kpi-${metric}`);
const bars = (page: Page) => page.getByTestId('reason-pareto').getByTestId('pareto-bar');
const bar = (page: Page, key: string) => page.locator(`[data-testid="pareto-bar"][data-key="${key}"]`);

test.describe('Downtime Analysis — AN01 / T24 (plan 3.3)', () => {
  test.beforeAll(async () => {
    test.setTimeout(180_000);
    const session = await authenticate(MANAGER.email, MANAGER.password);
    manager = session.accessToken;
    world = await seedDowntimeWorld(manager, (session.user as { tenantId: string }).tenantId);
  });

  test('tiles, Pareto with cumulative share, bad actors, reliability labels and drill-through', async ({ page }) => {
    const reports: ReportCall[] = [];
    await openPage(page, reports);
    await expect(menuLink(page, 'Downtime analysis')).toHaveAttribute('aria-current', 'page');

    // KPI tiles: the unit's union downtime (90 + 30 + 15 min) and occurrences; unknown → lower-bound note
    await expect(tile(page, 'downtime_total')).toHaveAttribute('data-value', '8100');
    await expect(tile(page, 'downtime_total').getByTestId('kpi-card-value')).toHaveText('2 h 15 min');
    await expect(tile(page, 'unknown_time').getByTestId('kpi-card-value')).toHaveText('15 min');
    await expect(tile(page, 'stop_count').getByTestId('kpi-card-value')).toHaveText('4');
    // the card's notices sit behind ONE "!" (owner 13 Dec 2026): the unclassified stop time is one of its lines
    await expect(page.getByTestId('kpi-summary-notices')).toHaveAccessibleName(/Some stop time is not classed planned or unplanned yet\./);
    // the page snapshot states approval once, on its first snapshot card (page 13 rulings 8, 9)
    await expect(page.getByTestId('snapshot-runs')).toContainText('Provisional');

    // Causes & Pareto › Downtime reasons: level 1 with the server's cumulative share reaching 100 %
    await downtimePage(page, 'Causes & Pareto');
    await downtimeView(page, 'Causes & Pareto views', 'Downtime reasons');
    await expect(bars(page)).toHaveCount(3);
    await expect(bars(page).first()).toHaveAttribute('data-key', world.reasons.mechanical);
    await expect(bars(page).first()).toHaveAttribute('data-value', '5400');
    await expect(bars(page).last()).toHaveAttribute('data-cumulative', '1');
    await expect(page.getByTestId('reason-pareto').getByTestId('pareto-cumulative').last()).toHaveText('100 %'); // its own column in the row; trailing zeros dropped

    // Causes & Pareto › Assets: the default first-out policy gives the earlier cause 60 min, then the later cause 30 min
    await downtimeView(page, 'Causes & Pareto views', 'Assets');
    const actors = page.getByTestId('bad-actors');
    await expect(page.getByRole('button', { name: 'About this card: Downtime by asset' })).toBeVisible();
    await expect(actors.locator(`[data-testid="bad-actor"][data-key="${world.assets.pump}"]`)).toHaveAttribute('data-value', '3600');
    await expect(actors.locator(`[data-testid="bad-actor"][data-key="${world.assets.valve}"]`)).toHaveAttribute('data-value', '1800');

    // Reliability: no failure-coded stops → MTBF null with its reason and the exposure; no repair evidence → labelled restore column
    await downtimePage(page, 'Reliability (MTBF/MTTR)');
    // the plant figures are KPI cards: the value, and for a "—" the server's reason on hover
    await expect(page.getByTestId('kpi-restore-card')).toHaveAccessibleName(/^Mean time to restore production/);
    await expect(page.getByTestId('kpi-mtbf-card').getByTestId('kpi-card-value')).toHaveText('—');
    await expect(page.getByTestId('kpi-mtbf-card')).toHaveAccessibleDescription(/No failures in the window/);
    await expect(page.getByTestId('kpi-exposure-card').getByTestId('kpi-card-value')).toHaveText(/\d/);

    // drill: Mechanical → its children; frequency; Bearing → exactly its events (count = bar frequency)
    await downtimePage(page, 'Causes & Pareto');
    await downtimeView(page, 'Causes & Pareto views', 'Downtime reasons');
    await bar(page, world.reasons.mechanical).click();
    await expect(page.getByTestId('pareto-breadcrumb')).toContainText('Mechanical');
    await expect(bars(page)).toHaveCount(2);
    await expect(bar(page, world.reasons.bearing)).toHaveAttribute('data-value', '3600');
    // the measure is a field of the page's one filter row (owner 13 Dec 2026, round 2)
    await page.getByRole('combobox', { name: 'Measure' }).selectOption('frequency');
    await expect(bar(page, world.reasons.bearing)).toHaveAttribute('data-value', '1');
    expect(new URL(page.url()).searchParams.get('reasons')).toBe(world.reasons.mechanical);
    await bar(page, world.reasons.bearing).focus();
    await page.keyboard.press('Enter');
    const drill = page.getByTestId('drill-events');
    await expect(drill).toHaveAttribute('data-reason-id', world.reasons.bearing);
    await expect(drill.getByTestId('event-row')).toHaveCount(1);
    await page.screenshot({ path: test.info().outputPath('downtime-analysis.png') });
  });

  test('T24: every widget asks with the same filters and shows the same calculation runs', async ({ page }) => {
    const reports: ReportCall[] = [];
    await openPage(page, reports);
    await expect(page.getByTestId('snapshot-runs')).toBeVisible();
    // the page snapshot's runs, on Overview's first snapshot card (the wrapper keeps the ids; none is on screen)
    const shown = await page.getByTestId('snapshot-runs').getAttribute('data-run-ids');
    // the crew comparison moved to Trends & comparisons (page 16): it must ask with the same filters and runs
    await downtimePage(page, 'Trends & comparisons');
    await downtimeView(page, 'Trends & comparisons views', 'Crew comparison');
    await expect(page.getByTestId('crew-comparison')).toBeVisible();
    const current = reports.filter((r) => r.url.searchParams.get('from') === world.from);
    // the snapshot widgets share one downtime-bundle read (was eight reads before 7801cae); the crew comparison is a
    // view of that read now (bundle-views.ts), so every read of the window must ask with the same filters and runs
    expect(current.some((r) => r.url.pathname.endsWith('/reports/downtime-bundle'))).toBe(true);
    expect(current.length).toBeGreaterThanOrEqual(1);
    for (const report of current) {
      expect(report.url.searchParams.get('to')).toBe(world.to);
      expect(report.url.searchParams.getAll('unitIds')).toEqual([world.unitId]);
      expect(report.url.searchParams.has('approvedOnly')).toBe(false);
      expect(report.url.searchParams.has('tenantId')).toBe(false);
    }
    const runIds = [...current[0].body.data.calculationRunIds].sort();
    expect(runIds).toHaveLength(3);
    for (const report of current) expect([...report.body.data.calculationRunIds].sort()).toEqual(runIds);
    expect(shown?.split(',').sort()).toEqual(runIds);
    // reads outside the snapshot keep their own status line; any shown names the same runs
    const metaCounts = await page.getByTestId('report-meta').evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-run-count')));
    for (const count of metaCounts.filter((c) => c !== '0')) expect(count).toBe('3');
    // export carries approved figures only: the period-summary export left the Downtime pages for Reports › Management ›
    // Exports (owner 13 Dec 2026); with drafts included (Revision "All periods") it stays closed and says why
    const scope = new URLSearchParams({ from: world.from, to: world.to, window: 'E2E day', units: world.unitId, approved: '0', view: 'exports' });
    await page.goto(`/reports/management?${scope.toString()}`);
    await expect(page.getByTestId('export-period-summary-start')).toBeDisabled({ timeout: 30_000 });
    await expect(page.getByTestId('export-period-summary-start')).toHaveAccessibleDescription(/approved figures only/);
  });

  test('tablet viewport and keyboard: filters reach the URL, timeline opens the event page', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await openPage(page, []);
    await downtimePage(page, 'Trends & comparisons'); // the trend grouping is in the band of the time trend (page 16)
    await page.locator('#downtime-trend').selectOption('shift');
    await expect.poll(() => new URL(page.url()).searchParams.get('trend')).toBe('shift');
    await expect(page.getByRole('heading', { name: 'Downtime by shift' })).toBeVisible();
    await downtimePage(page, 'Stops & timeline');
    await downtimeView(page, 'Stops & timeline views', 'Stop timeline');
    const segments = page.getByTestId('state-timeline').getByTestId('timeline-segment');
    await expect(segments).toHaveCount(4);
    await segments.first().focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('event-detail')).toBeVisible();
    await page.goBack();
    await expect(page.getByTestId('downtime-analysis')).toBeVisible();
    const width = await page.evaluate(() => document.querySelector('[data-testid="downtime-analysis"]')?.scrollWidth ?? 0);
    expect(width).toBeLessThanOrEqual(1024);
  });
});
