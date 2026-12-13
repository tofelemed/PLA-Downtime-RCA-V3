import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import { AnalysisSnapshotContext } from '@/features/analysis-navigation/analysis-snapshot-context';
import type { CapacityGapReportView, CapacityGapRowView, CapacityKindView } from '@/api/v2/types/capacity-gap';
import type { RateKind } from '@/api/v2/types/profiles';
import { plantClockReply } from '@/test/plant-clock-view';
import { actAs } from '@/test/acting-user';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
const env = vi.hoisted(() => ({ units: [{ id: 'u1', name: 'Reactor 1' }] as { id: string; name: string }[] }));
vi.mock('@/features/event-hub/use-event-hub-env', () => ({
  useEventHubEnv: () => ({ timezone: 'Asia/Tehran', units: env.units, unitName: (id: string) => id }),
}));

const { CapacityGapPage } = await import('./capacity-gap-page');
const { AnalyticsHeader } = await import('../components/analytics-header');
const { ReportChrome } = await import('../components/report-chrome');

const kind = (value: string | null, timebase: CapacityKindView['timebase'] = 'h'): CapacityKindView => ({
  value,
  uom: value === null ? null : 't',
  timebase: value === null ? null : timebase,
  rateVersionId: value === null ? null : `r-${value}`,
  version: value === null ? null : 1,
  effectiveFrom: value === null ? null : '2026-10-01T00:00:00.000Z',
  effectiveTo: null,
});

const RATES: Record<RateKind, CapacityKindView> = {
  nameplate: kind('150'),
  demonstrated: kind('132.123456789'),
  sustained: kind('120', 'd'),
  planning: kind(null),
  budget: kind(null),
  forecast: kind('100'),
};

const ROW: CapacityGapRowView = {
  profileId: 'p1',
  profileVersion: 1,
  unitId: 'u1',
  unitName: 'Reactor 1',
  productId: 'pr1',
  productName: 'HDPE-A',
  operatingMode: 'normal',
  quantityUom: 't',
  rates: RATES,
  gaps: [
    { upper: 'nameplate', lower: 'demonstrated', gap: '17.876543211', ratio: '0.11917695', reason: null },
    { upper: 'demonstrated', lower: 'sustained', gap: null, ratio: null, reason: 'timebase_mismatch' },
    { upper: 'sustained', lower: 'planning', gap: null, ratio: null, reason: 'not_set' },
  ],
  ratios: [
    { numerator: 'sustained', denominator: 'nameplate', ratio: null, reason: 'timebase_mismatch' },
    { numerator: 'planning', denominator: 'sustained', ratio: null, reason: 'not_set' },
  ],
};

const REPORT: CapacityGapReportView = { at: '2026-10-19T08:00:00.000Z', items: [ROW], limit: 200, truncated: true, asOf: '2026-10-19T08:00:01.000Z' };
const SNAPSHOT = { scopeLabel: 'Reactor 1 · Last 7 days', timezone: 'Asia/Tehran', timezoneIsFallback: false };

const report = vi.hoisted(() => ({ empty: false, mode: 'normal' }));

describe('Capacity gap page (page 8)', () => {
  let urls: URL[];
  beforeEach(() => {
    urls = [];
    actAs('SuperAdmin');
    Object.assign(report, { empty: false, mode: 'normal' });
    env.units = [{ id: 'u1', name: 'Reactor 1' }];
    vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string) => {
        const url = new URL(input);
        urls.push(url);
        const clock = plantClockReply(url);
        if (clock) return new Response(JSON.stringify(clock), { status: 200, headers: { 'Content-Type': 'application/json' } });
        const shown = { ...REPORT, items: [{ ...ROW, operatingMode: report.mode }] };
        const body = url.pathname.endsWith('/reports/capacity-gap') ? (report.empty ? { ...REPORT, items: [], truncated: false } : shown) : { items: [], nextCursor: null, asOf: REPORT.asOf, scope: { tenantId: 'tenant-a' } };
        return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }),
    );
    configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
  });
  afterEach(() => vi.unstubAllGlobals());

  const renderPage = (search = '', unitIds: string[] = ['u1'], productIds: string[] = []) => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const scope = { unitIds, productIds } as Parameters<typeof CapacityGapPage>[0]['scope'];
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[`/pla-analytics/capacity-gap${search}`]}>
          <AnalysisSnapshotContext.Provider value={SNAPSHOT}>
            <ReportChrome approvedOnly={false} ownEmpty>
              <CapacityGapPage scope={scope} onChange={() => undefined} />
            </ReportChrome>
          </AnalysisSnapshotContext.Provider>
        </MemoryRouter>
      </QueryClientProvider>,
    );
  };
  const firstRow = async () => {
    const row = (await screen.findByTestId('capacity-nameplate')).closest('tr');
    expect(row).not.toBeNull();
    return within(row as HTMLElement);
  };

  it("rates in the plant's digits with their unit, the server value on hover", async () => {
    renderPage();
    const cells = await firstRow();
    expect(cells.getByTestId('capacity-nameplate')).toHaveTextContent(/^150 t\/h$/);
    expect(within(cells.getByTestId('capacity-nameplate')).getByTitle('150')).toBeInTheDocument();
    expect(cells.getByTestId('capacity-demonstrated')).toHaveTextContent(/^132\.1 t\/h$/);
    expect(within(cells.getByTestId('capacity-demonstrated')).getByTitle('132.123456789')).toBeInTheDocument();
    expect(cells.getByTestId('capacity-sustained')).toHaveTextContent(/^120 t\/d$/);
    expect(cells.getByTestId('capacity-forecast')).toHaveTextContent(/^100 t\/h$/);
  });

  const glyphLines = (card: HTMLElement) => within(card).getByTestId('card-notices').getAttribute('aria-label') ?? '';

  it('8.1 · a kind not set on any row is named in the table card\'s one "!"; its column and the steps and ratios that need it drop out', async () => {
    renderPage();
    const cells = await firstRow();
    expect(glyphLines(screen.getByTestId('capacity-gap-card'))).toContain('Not set on any profile: Planning, Budget');
    for (const id of ['capacity-planning', 'capacity-budget', 'capacity-gap-2', 'capacity-ratio-planning']) expect(cells.queryByTestId(id)).toBeNull();
    expect(screen.queryByRole('columnheader', { name: 'Planning' })).toBeNull();
    expect(screen.queryByRole('columnheader', { name: 'Sustained − Planning' })).toBeNull();
    expect(screen.getByRole('columnheader', { name: 'Sustained ÷ Nameplate' })).toBeInTheDocument();
  });

  it('a step is one value with its unit (its share is on the ladder); derived not set reads —', async () => {
    renderPage();
    const cells = await firstRow();
    expect(cells.getByTestId('capacity-gap-0')).toHaveTextContent(/^17\.9 t\/h$/);
    expect(within(cells.getByTestId('capacity-gap-0')).getByTitle('17.876543211')).toHaveTextContent('17.9 t/h');
    expect(cells.getByTestId('capacity-gap-1')).toHaveTextContent(/^different timebases \(not converted\)$/);
    expect(cells.getByTestId('capacity-ratio-sustained')).toHaveTextContent(/^different timebases \(not converted\)$/);
  });

  it('step headings are their two kinds, with no share line', async () => {
    renderPage();
    await firstRow();
    expect(screen.getByRole('columnheader', { name: 'Nameplate − Demonstrated' })).not.toHaveTextContent('% of');
    for (const cell of screen.getAllByRole('cell')) expect(cell).not.toHaveTextContent('% of');
  });

  it('truncation and the unset kinds are ONE "!" on the table card, one line each; no text row above the table', async () => {
    renderPage();
    await firstRow();
    const card = screen.getByTestId('capacity-gap-card');
    expect(glyphLines(card)).toContain('Only the first 200 profiles are shown: choose units or products to narrow the report.');
    expect(screen.queryByRole('status', { name: /Only the first/ })).toBeNull();
    expect(within(card).getAllByTestId('card-notices')).toHaveLength(1);
  });

  it('the ladder: the four rates as KPI cards (label, icon, value; meaning on hover), "—" for a kind not set', async () => {
    renderPage();
    await firstRow();
    expect(within(screen.getByTestId('capacity-kpi-nameplate')).getByTestId('kpi-card-value')).toHaveTextContent('150 t/h');
    expect(within(screen.getByTestId('capacity-kpi-sustained')).getByTestId('kpi-card-value')).toHaveTextContent('120 t/d');
    expect(within(screen.getByTestId('capacity-kpi-planning')).getByTestId('kpi-card-value')).toHaveTextContent('—');
    expect(screen.getByTestId('capacity-kpi-planning')).toHaveTextContent('Not set: no approved planning rate in force');
    expect(screen.getByTestId('capacity-kpi-sustained')).toHaveAttribute('href', '/planning/profiles/p1');
  });

  it('the ladder card: titled by its one profile, the "?" with the formula and the rule, one "!" for a rate in another unit', async () => {
    renderPage();
    await firstRow();
    const card = screen.getByTestId('capacity-ladder-card');
    expect(within(card).getByRole('heading', { level: 2 })).toHaveTextContent('Rate ladder · HDPE-A');
    expect(within(card).getByTestId('capacity-not-drawn')).toBeInTheDocument();
    expect(screen.queryByTestId('capacity-profile')).toBeNull();
    await userEvent.click(within(card).getByRole('button', { name: /^About this card/ }));
    const dialog = await screen.findByRole('dialog', { name: 'About the capacity gap' });
    expect(within(dialog).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['Formula', 'Rule']);
    expect(screen.getAllByRole('button', { name: /^About / })).toHaveLength(1);
  });

  it('several profiles: a picker top right of the ladder card chooses the one drawn', async () => {
    const other = { ...ROW, profileId: 'p2', productName: 'HDPE-B', rates: { ...RATES, nameplate: kind('90') } };
    vi.mocked(fetch).mockImplementation(async (input) => {
      const url = new URL(String(input));
      const clock = plantClockReply(url);
      const body = clock ?? (url.pathname.endsWith('/reports/capacity-gap') ? { ...REPORT, truncated: false, items: [ROW, other] } : { items: [], nextCursor: null });
      return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
    });
    renderPage();
    const picker = await screen.findByTestId('capacity-profile');
    expect(within(screen.getByTestId('capacity-kpi-nameplate')).getByTestId('kpi-card-value')).toHaveTextContent('150 t/h');
    await userEvent.selectOptions(picker, 'p2');
    expect(within(screen.getByTestId('capacity-kpi-nameplate')).getByTestId('kpi-card-value')).toHaveTextContent('90 t/h');
  });

  it('a row opens its profile for analysis roles (whole row, no link underline in the cell)', async () => {
    renderPage();
    const cells = await firstRow();
    expect(cells.queryByRole('link')).toBeNull();
    const row = screen.getByRole('row', { name: /Open the profile of HDPE-A/ });
    expect(row).toBeInTheDocument();
  });

  it('rows are plain for operators', async () => {
    actAs('operator');
    renderPage();
    const cells = await firstRow();
    expect(cells.getByText('HDPE-A')).toBeInTheDocument();
    expect(screen.queryByRole('row', { name: /Open the profile/ })).toBeNull();
  });

  it('mode label', async () => {
    report.mode = 'startup';
    renderPage();
    const cells = await firstRow();
    expect(cells.getByText('HDPE-A (Startup)')).toBeInTheDocument();
  });

  it('unit column only with several units in scope', async () => {
    renderPage('', ['u1']);
    await firstRow();
    expect(screen.queryByRole('columnheader', { name: 'Unit' })).toBeNull();
  });

  it('8.2 · with several units the unit is a group heading row, not a repeated column; Product stays at the start edge', async () => {
    env.units = [{ id: 'u1', name: 'Reactor 1' }, { id: 'u2', name: 'Reactor 2' }];
    renderPage('', []);
    await firstRow();
    expect(screen.queryByRole('columnheader', { name: 'Unit' })).toBeNull();
    const group = screen.getByRole('rowheader', { name: 'Reactor 1' });
    expect(group).toHaveAttribute('scope', 'rowgroup');
    expect(screen.getByRole('columnheader', { name: 'Product' })).toHaveClass('sticky', 'start-0');
  });

  it('no basis line or explanatory text (the As of filter says the date); no foot strip', async () => {
    renderPage();
    await firstRow();
    expect(screen.queryByTestId('card-basis')).toBeNull();
    expect(screen.queryByText(/Approved rates in force at/)).toBeNull();
    expect(screen.queryByTestId('capacity-foot-strip')).toBeNull();
  });

  it('sends units, products and the as-of instant to the server', async () => {
    renderPage('?asOf=2026-10-19', ['u1'], ['pr1']);
    await firstRow();
    const request = urls.find((url) => url.pathname.endsWith('/reports/capacity-gap'));
    expect(request?.searchParams.getAll('unitIds')).toEqual(['u1']);
    expect(request?.searchParams.getAll('productIds')).toEqual(['pr1']);
    // the server start of that production day: 06:00 Tehran (UTC+03:30), never plant midnight (Task 1.8b)
    expect(request?.searchParams.get('at')).toBe('2026-10-19T02:30:00.000Z');
  });

  it('no profile in force: the card says so itself, not "No data for these dates" / "Try other dates or units"', async () => {
    report.empty = true;
    renderPage();
    expect(await screen.findByText('No approved production profile is in force for these units and products at this date.')).toBeInTheDocument();
    expect(screen.queryByText(/No data for these dates|Try other dates/)).toBeNull();
  });

  it('the header is the title only: no description, scope line, window or zone badge (the As of filter says the date)', () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <AnalyticsHeader title="Capacity gap" />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(screen.getByRole('heading', { name: 'Capacity gap' })).toBeTruthy();
    expect(screen.queryByTestId('analytics-as-of-header')).toBeNull();
    expect(screen.queryByText(/Approved nameplate, demonstrated|Periods are grouped/)).toBeNull();
    expect(screen.queryByText(/Last 7 days/)).toBeNull();
    expect(screen.queryByTestId('scope-header')).toBeNull();
  });
});
