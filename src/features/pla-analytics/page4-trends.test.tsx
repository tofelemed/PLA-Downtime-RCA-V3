import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';
import { configureV2Session } from '@/api/v2/config';
import { PLA_PAGES } from '@/features/analysis-navigation/analysis-pages';
import { actAs } from '@/test/acting-user';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));
vi.mock('@/features/event-hub/event-hub-env', () => ({ EventHubEnvProvider: ({ children }: { children: ReactNode }) => children }));
vi.mock('@/features/event-hub/use-event-hub-env', () => ({
  useEventHubEnv: () => ({ tenantId: 'tenant-a', timezone: 'Asia/Tehran', timezoneIsFallback: false, units: [], unitsLoading: false, allReasonCodes: [], reasonCodes: [], unitName: (id: string) => id, reasonName: (id: string) => id }),
}));
vi.mock('@/features/pla-analytics/charts/series-chart', () => ({
  SeriesChart: ({ series, below }: { series: ReadonlyArray<{ label: string }>; below?: ReactNode }) => <><output data-testid="chart-series">{series.map((entry) => entry.label).join(';')}</output>{below}</>,
}));
vi.mock('@/api/v2/queries/plant-clock', async () => (await import('@/test/plant-clock-view')).plantClockModuleMock());
const mode = vi.hoisted(() => ({ isDeclared: false, isLoading: false }));
vi.mock('@/features/accounting-mode/use-loss-accounting-mode', () => ({ useLossAccountingMode: () => ({ isDeclared: mode.isDeclared, anyDeclared: mode.isDeclared, isDay: mode.isDeclared, isLoading: mode.isLoading }) }));

const fixture = vi.hoisted(() => ({ empty: false, ratio: 0.98, missing: 3, totals: [] as Array<{ uom: string | null; excludedSlices: number }>, cubic: false }));
const { PlaAnalyticsPage } = await import('./pla-analytics-page');
const FROM = '2026-10-17T02:30:00.000Z';
const TO = '2026-10-24T02:30:00.000Z';
const WINDOW = `from=${FROM}&to=${TO}&units=u1`;
const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
const envelope = (data: unknown) => ({ data, asOf: TO, calculationRunId: null, policyVersion: 'oee_policy@2', scope: { tenantId: 'tenant-a' }, coverage: { from: FROM, to: TO, ratio: fixture.ratio }, dataQuality: { missingCount: fixture.missing, provisionalCount: 1 }, isProvisional: true });

const metrics = ['availability', 'performance', 'quality', 'oee'].map((metric) => ({ metric, value: '0.9', numerator: '9', denominator: '10', unit: 'ratio', quality: 'ok', reason: null, rows: 1, missing: 0 }));
const GROUPS: Readonly<Record<string, unknown[]>> = {
  day: [{ key: '2026-10-17', label: null, metrics }],
  unit: [{ key: 'u1', label: null, metrics }, { key: 'u2', label: null, metrics }],
  product: [{ key: 'p1', label: null, metrics }, { key: null, label: null, metrics }],
};
const bucket = (key: string, over: object) => ({ key, uom: 't', unaccounted: '60', overAccounted: '0', overproduction: '0', plan: '420', actual: '360', shortfall: '60', unexplained: '61', explained: '0', unexplainedOfPlan: '0.014', unexplainedOfShortfall: '0.146', unexplainedTarget: '0.1', unexplainedAboveTarget: true, periods: 3, excludedSlices: 0, ...over });
const total = (uom: string | null, excludedSlices: number) => ({ ...bucket('total', { uom }), excludedSlices });

const DAY_4NOV = { unitId: 'u1', localDate: '2026-11-04', periodId: 'd1', planId: 'p1' };

function reportData(url: URL): object {
  const dayAccounted = url.searchParams.get('groupBy') === 'shift' ? [DAY_4NOV] : [];
  const runs = { calculationRunIds: ['run-1', 'run-2'], dayAccounted };
  if (url.pathname.endsWith('/oee')) {
    const groupBy = url.searchParams.get('groupBy') ?? 'day';
    return { ...runs, label: 'Operational OEE (ISO 22400)', policy: url.searchParams.get('policy'), groupBy, groups: fixture.empty ? [] : GROUPS[groupBy] ?? GROUPS.day, total: metrics };
  }
  const buckets = [bucket('2026-10-17', {}), bucket('2026-10-18', { unaccounted: '10', unexplainedOfShortfall: '0.05', unexplainedAboveTarget: false }), ...(fixture.cubic ? [bucket('2026-10-17', { uom: 'm³' })] : [])];
  return { ...runs, groupBy: 'day', ledger: 'plan', buckets: fixture.empty ? [] : buckets, totals: fixture.totals.map((row) => total(row.uom, row.excludedSlices)) };
}

describe('Page 4 — PLA trends (D12, rulings 1–22)', () => {
  let client: QueryClient;
  let calls: URL[];
  const open = (path: string) =>
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>{PLA_PAGES.map((page) => <Route key={page.path} path={page.path} element={<PlaAnalyticsPage />} />)}</Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
  const drillRow = (lead: string) => screen.getByText(lead).closest('p') as HTMLElement;
  beforeEach(() => {
    Object.assign(mode, { isDeclared: false, isLoading: false });
    Object.assign(fixture, { empty: false, ratio: 0.98, missing: 3, totals: [{ uom: 't', excludedSlices: 4 }, { uom: null, excludedSlices: 3 }], cubic: false });
    calls = [];
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
    vi.stubGlobal('fetch', vi.fn(async (input: string) => {
      const url = new URL(input);
      calls.push(url);
      if (url.pathname.includes('/reports/')) return json(envelope(reportData(url)));
      return json({ items: [], nextCursor: null, asOf: TO, scope: { tenantId: 'tenant-a' } });
    }));
  });
  afterEach(() => {
    client.clear();
    vi.unstubAllGlobals();
    actAs('SuperAdmin');
  });

  it('1 · the four series modes are a row of views, ?series= kept, no "Show" select', async () => {
    open(`/pla-analytics/trends?${WINDOW}`);
    await screen.findByTestId('pla-oee-trend');
    const links = within(screen.getByRole('navigation', { name: 'Trends views' })).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual(['OEE over time', 'Unaccounted over time', 'OEE by unit', 'OEE by product']);
    expect(links[0]).toHaveAttribute('aria-current', 'page');
    expect(links[0].getAttribute('href')).not.toContain('series=');
    expect(links[1].getAttribute('href')).toContain('series=residual');
    expect(screen.queryByLabelText('Show')).toBeNull();
  });

  it('2 · Trend by and the OEE policy are band fields named by their options', async () => {
    const { unmount } = open(`/pla-analytics/trends?${WINDOW}`);
    const trendBy = await screen.findByRole('combobox', { name: 'Trend by' });
    const options = (select: HTMLElement) => within(select).getAllByRole('option') as HTMLOptionElement[];
    expect(options(trendBy).map((option) => [option.textContent, option.value])).toEqual([['By shift', 'shift'], ['By day', 'day'], ['By week', 'week'], ['By month', 'month']]);
    const policy = screen.getByRole('combobox', { name: 'OEE policy' });
    expect(options(policy).map((option) => option.textContent)).toEqual(['OEE', 'Reconciled PLA OEE']);
    for (const name of ['Trend by', 'OEE policy']) expect(screen.getByText(name, { selector: 'label' })).toHaveClass('sr-only');
    expect(trendBy).toHaveAttribute('data-testid', 'trend-by');
    expect(policy).toHaveAttribute('data-testid', 'trend-policy');
    unmount();
    const residual = open(`/pla-analytics/trends?${WINDOW}&series=residual`);
    await screen.findByTestId('pla-residual-trend');
    expect(screen.queryByRole('combobox', { name: 'OEE policy' })).toBeNull();
    residual.unmount();
    open(`/pla-analytics/trends?${WINDOW}&series=units`);
    await screen.findByTestId('pla-oee-units');
    expect(screen.queryByRole('combobox', { name: 'Trend by' })).toBeNull();
  });

  it('3 · titles that repeat the band are screen-reader headings; the unaccounted title keeps its ledger', async () => {
    const { unmount } = open(`/pla-analytics/trends?${WINDOW}`);
    expect(await screen.findByRole('heading', { level: 2, name: 'OEE by day' })).toHaveClass('sr-only');
    unmount();
    open(`/pla-analytics/trends?${WINDOW}&series=residual`);
    const heading = await screen.findByRole('heading', { level: 2 });
    expect(heading).toHaveTextContent(/^Unaccounted \/ over-accounted \(plan ledger\)$/);
    expect(heading).not.toHaveClass('sr-only');
  });

  it('4 · one help button per card; no ⓘ, no Details; no ISO 22400 or Operational', async () => {
    open(`/pla-analytics/trends?${WINDOW}`);
    await screen.findByTestId('oee-trend');
    expect(document.querySelectorAll('button[aria-label^="About"]')).toHaveLength(1);
    expect(document.querySelector('summary')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'About this card: OEE by day' }));
    const dialog = await screen.findByRole('dialog', { name: 'About the OEE trend' });
    const headings = within(dialog).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent);
    expect(headings).toEqual(['What it shows', 'How the figures fit together', 'Figures', 'Where the figures lead', 'Policy and grain', 'When figures are missing', 'Data basis']);
    const basis = within(dialog).getByRole('heading', { level: 3, name: 'Data basis' }).closest('section') as HTMLElement;
    expect(basis).toHaveTextContent('2 calculation runs');
    expect(basis).toHaveTextContent('as of');
    expect(document.body.textContent).not.toMatch(/ISO 22400|Operational/);
  });

  it('5 · one warning note with the missing count; "approved" under Approved only', async () => {
    for (const series of ['', '&series=residual', '&series=units', '&series=products']) {
      const view = open(`/pla-analytics/trends?${WINDOW}${series}`);
      expect(await screen.findByTestId('snapshot-incomplete')).toHaveTextContent('Totals are incomplete: 98 % of periods calculated (3 periods missing)');
      expect(screen.getAllByTestId('snapshot-incomplete')).toHaveLength(1);
      view.unmount();
    }
    open(`/pla-analytics/trends?${WINDOW}&approved=1`);
    expect(await screen.findByTestId('snapshot-incomplete')).toHaveTextContent('Totals are incomplete: 98 % of periods approved (3 periods missing).');
    expect(screen.queryByTestId('provisional-mark')).toBeNull();
  });

  it('6 · OEE chart drills: Availability and Performance to loss events, Quality to dispositions, OEE none', async () => {
    open(`/pla-analytics/trends?${WINDOW}`);
    await screen.findByTestId('oee-trend');
    const row = drillRow('Show what is behind a line:');
    const links = within(row).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual(['Availability', 'Performance', 'Quality']);
    const availability = links[0].getAttribute('href') ?? '';
    expect(availability).toMatch(/^\/pla-analytics\/losses\?/);
    expect(availability).toContain('breakdown=loss-events');
    expect(availability).toContain('oee=availability');
    expect(availability).not.toContain('series=');
    expect(links[2].getAttribute('href')).toMatch(/^\/pla-analytics\/reconciliation\?.*periods=quality/);
    expect(within(row).queryByRole('link', { name: 'OEE' })).toBeNull();
  });

  it('7 · unaccounted table: grain first, unit in the headings, dates in the plant short form', async () => {
    open(`/pla-analytics/trends?${WINDOW}&series=residual`);
    const card = await screen.findByTestId('residual-trend');
    const headers = within(card).getAllByRole('columnheader');
    expect(headers.map((header) => header.textContent)).toEqual(['Day', 'Unaccounted (t)', 'Over-accounted (t)', 'Overproduction (t)', 'Unaccounted / gap', 'Unaccounted / plan', 'Periods']);
    expect(headers[1].querySelector('span.normal-case')).toHaveTextContent('(t)');
    // UI review 4.2: at 1000 px the long figure headings wrap to two lines; the grain and the cells stay on one line
    for (const header of headers.slice(1, 6)) expect(header).toHaveClass('whitespace-normal');
    expect(headers[0]).toHaveClass('whitespace-nowrap');
    expect(within(card).getAllByRole('cell', { name: '60.00' }).length).toBeGreaterThan(0);
    expect(card).not.toHaveTextContent('60.00 t');
    const first = within(card).getAllByTestId('residual-bucket')[0];
    expect(first).toHaveTextContent(/^17 Oct 2026$/);
    expect(first).toHaveAttribute('data-key', '2026-10-17');
    expect(first).toHaveAttribute('data-unaccounted', '60');
  });

  it('8 · above target is tone, glyph and words; the target stays in the accessible name', async () => {
    open(`/pla-analytics/trends?${WINDOW}&series=residual`);
    const card = await screen.findByTestId('residual-trend');
    const [flagged, plain] = within(card).getAllByTestId('unexplained-share');
    expect(flagged).toHaveTextContent('14.6 % above target');
    expect(flagged.querySelector('svg')).not.toBeNull();
    expect(flagged).toHaveAttribute('data-above-target', 'true');
    expect(flagged).toHaveClass('text-status-danger-fg');
    expect(flagged.closest('td')).toHaveAccessibleName(/target < 10 %/);
    expect(plain).not.toHaveTextContent('above target');
  });

  it('9 · unaccounted chart drills to reconciliation; overproduction none', async () => {
    open(`/pla-analytics/trends?${WINDOW}&series=residual`);
    await screen.findByTestId('residual-trend');
    const links = within(drillRow('Show what is behind a bar:')).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual(['Unaccounted', 'Over-accounted']);
    for (const link of links) expect(link.getAttribute('href')).toMatch(/^\/pla-analytics\/reconciliation\?/);
    expect(screen.queryByRole('link', { name: 'Overproduction' })).toBeNull();
  });

  it('10 · the unaccounted note adds the slices left out, per unit of measure, never summed', async () => {
    const note = async () => (await screen.findByTestId('snapshot-incomplete')).textContent ?? '';
    const cases: Array<[typeof fixture.totals, number, (text: string) => void]> = [
      [[{ uom: 't', excludedSlices: 4 }, { uom: null, excludedSlices: 3 }], 0.98, (text) => expect(text).toMatch(/\(3 periods missing\); 4 product parts of periods left out \(target or actual unknown\)\.$/)],
      [[{ uom: 't', excludedSlices: 4 }, { uom: 'm³', excludedSlices: 1 }], 0.98, (text) => expect(text).toContain('4 in t, 1 in m³')],
      [[{ uom: 't', excludedSlices: 0 }], 0.98, (text) => expect(text).not.toContain('left out')],
      [[{ uom: 't', excludedSlices: 4 }], 1, (text) => expect(text).toBe('Totals are incomplete: 4 product parts of periods left out (target or actual unknown).')],
    ];
    for (const [totals, ratio, check] of cases) {
      Object.assign(fixture, { totals, ratio, missing: ratio === 1 ? 0 : 3 });
      client.clear();
      const view = open(`/pla-analytics/trends?${WINDOW}&series=residual`);
      await screen.findByTestId('residual-trend');
      check(await note());
      view.unmount();
    }
  });

  it('4.7 · several units of measure: a heading with the unit above each chart and table; one unit: none', async () => {
    const view = open(`/pla-analytics/trends?${WINDOW}&series=residual`);
    await screen.findByTestId('residual-trend');
    expect(screen.queryAllByTestId('residual-uom-heading')).toHaveLength(0);
    view.unmount();
    fixture.cubic = true;
    client.clear();
    open(`/pla-analytics/trends?${WINDOW}&series=residual`);
    await screen.findByTestId('residual-trend');
    expect((await screen.findAllByTestId('residual-uom-heading')).map((h) => h.textContent)).toEqual(['t', 'm³']);
  });

  it('11 · OEE by unit rows open the unit\'s loss events; product rows have no link', async () => {
    const { unmount } = open(`/pla-analytics/trends?${WINDOW}&series=units`);
    const unit = await within(await screen.findByTestId('oee-by-unit')).findByRole('link', { name: 'u1' });
    expect(unit.getAttribute('href')).toContain('units=u1');
    expect(unit.getAttribute('href')).toContain('breakdown=loss-events');
    unmount();
    open(`/pla-analytics/trends?${WINDOW}&series=products`);
    const table = await screen.findByTestId('oee-by-product');
    expect(within(table).queryAllByRole('link')).toHaveLength(0);
    await userEvent.click(screen.getByRole('button', { name: /^About this card: OEE by product/ }));
    const leads = within(await screen.findByRole('dialog')).getByRole('heading', { level: 3, name: 'Where the figures lead' }).closest('section');
    expect(leads).toHaveTextContent('no product filter');
  });

  it('12 · the foot strip steps through the views, then OEE', async () => {
    const { unmount } = open(`/pla-analytics/trends?${WINDOW}`);
    await screen.findByTestId('pla-oee-trend');
    expect(within(screen.getByTestId('pla-foot-strip')).getByRole('link', { name: 'Next: Unaccounted over time →' }).getAttribute('href')).toContain('series=residual');
    unmount();
    open(`/pla-analytics/trends?${WINDOW}&series=products`);
    await screen.findByTestId('pla-oee-products');
    expect(within(screen.getByTestId('pla-foot-strip')).getByRole('link', { name: 'Next: OEE →' }).getAttribute('href')).toMatch(/^\/pla-analytics\/oee\?/);
  });

  it('13 · declared plant: one view, no row, no OEE request, fallback, next is Reconciliation', async () => {
    mode.isLoading = true;
    const loading = open(`/pla-analytics/trends?${WINDOW}`);
    expect(await screen.findByTestId('pla-mode-loading')).toBeInTheDocument();
    expect(screen.queryByTestId('analytics-filters')).toBeNull();
    loading.unmount();
    Object.assign(mode, { isDeclared: true, isLoading: false });
    open(`/pla-analytics/trends?${WINDOW}&series=units`);
    await screen.findByTestId('residual-trend');
    expect(screen.queryByRole('navigation', { name: 'Trends views' })).toBeNull();
    expect(screen.queryByRole('combobox', { name: 'OEE policy' })).toBeNull();
    expect(within(screen.getByTestId('pla-foot-strip')).getByRole('link', { name: 'Next: Reconciliation & data quality →' })).toBeInTheDocument();
    expect(calls.some((url) => url.pathname.endsWith('/reports/oee'))).toBe(false);
    await userEvent.click(screen.getByRole('button', { name: /^About this card: Unaccounted/ }));
    expect(within(await screen.findByRole('dialog')).getByRole('heading', { level: 3, name: 'Declared accounting' })).toBeInTheDocument();
  });

  it('14 · empty cards say what is missing', async () => {
    fixture.empty = true;
    for (const series of ['', '&series=residual', '&series=units']) {
      const view = open(`/pla-analytics/trends?${WINDOW}${series}`);
      expect(await screen.findByText('No calculated period in this window.')).toBeInTheDocument();
      expect(screen.queryByText(/No data for these dates/)).toBeNull();
      view.unmount();
    }
  });

  it('15 · operator: same views, no Reports & exports', async () => {
    actAs('operator');
    const { unmount } = open(`/pla-analytics/trends?${WINDOW}`);
    await screen.findByTestId('oee-trend');
    expect(within(screen.getByRole('navigation', { name: 'Trends views' })).getAllByRole('link')).toHaveLength(4);
    expect(drillRow('Show what is behind a line:')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Reports & exports' })).toBeNull();
    unmount();
    open(`/pla-analytics/trends?${WINDOW}&series=units`);
    expect(await within(await screen.findByTestId('oee-by-unit')).findByRole('link', { name: 'u1' })).toBeInTheDocument();
  });

  it('16 · by shift both cards name the days accounted as one daily total and open them (4.10a, F4); by day none', async () => {
    const F4 = 'This day was recorded as one daily total, so there are no separate shift or crew figures. Open the day to see its totals.';
    const { unmount } = open(`/pla-analytics/trends?${WINDOW}&trend=shift`);
    const oee = await screen.findByTestId('oee-trend');
    expect(within(oee).getByTestId('day-accounted-note')).toHaveTextContent(F4);
    expect(within(oee).getByRole('link', { name: '4 Nov 2026' })).toHaveAttribute('href', '/plans/p1/periods/d1');
    unmount();
    const residual = open(`/pla-analytics/trends?${WINDOW}&trend=shift&series=residual`);
    expect(within(await screen.findByTestId('residual-trend')).getByTestId('day-accounted-note')).toHaveTextContent(F4);
    residual.unmount();
    open(`/pla-analytics/trends?${WINDOW}`);
    expect(within(await screen.findByTestId('oee-trend')).queryByTestId('day-accounted-note')).toBeNull();
  });
});
