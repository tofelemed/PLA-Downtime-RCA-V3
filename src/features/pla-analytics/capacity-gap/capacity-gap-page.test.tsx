import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import { AnalysisSnapshotContext } from '@/features/analysis-navigation/analysis-snapshot-context';
import type { CapacityGapReportView, CapacityGapRowView, CapacityKindView } from '@/api/v2/types/capacity-gap';
import type { RateKind } from '@/api/v2/types/profiles';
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
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string) => {
        const url = new URL(input);
        urls.push(url);
        const shown = { ...REPORT, items: [{ ...ROW, operatingMode: report.mode }] };
        const body = url.pathname.endsWith('/reports/capacity-gap') ? (report.empty ? { ...REPORT, items: [], truncated: false } : shown) : { items: [], nextCursor: null, asOf: REPORT.asOf, scope: { tenantId: 'tenant-a' } };
        return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }),
    );
    configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
  });
  afterEach(() => vi.unstubAllGlobals());

  const renderPage = (search = '', unitIds: string[] = ['u1']) => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const scope = { unitIds } as Parameters<typeof CapacityGapPage>[0]['scope'];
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
    expect(cells.getByTestId('capacity-nameplate')).toHaveTextContent(/^150\.00 t\/h$/);
    expect(within(cells.getByTestId('capacity-nameplate')).getByTitle('150')).toBeInTheDocument();
    expect(cells.getByTestId('capacity-demonstrated')).toHaveTextContent(/^132\.12 t\/h$/);
    expect(within(cells.getByTestId('capacity-demonstrated')).getByTitle('132.123456789')).toBeInTheDocument();
    expect(cells.getByTestId('capacity-sustained')).toHaveTextContent(/^120\.00 t\/d$/);
    expect(cells.getByTestId('capacity-planning')).toHaveTextContent(/^not set$/);
    expect(cells.getByTestId('capacity-budget')).toHaveTextContent(/^not set$/);
  });

  it('a step carries its unit and its share; derived not set reads —', async () => {
    renderPage();
    const cells = await firstRow();
    expect(cells.getByTestId('capacity-gap-0')).toHaveTextContent('17.88 t/h');
    expect(cells.getByTestId('capacity-gap-0')).toHaveTextContent('11.9 %');
    expect(cells.getByTestId('capacity-gap-0')).not.toHaveTextContent('ratio');
    expect(within(cells.getByTestId('capacity-gap-0')).getByTitle('17.876543211')).toHaveTextContent('17.88 t/h');
    expect(within(cells.getByTestId('capacity-gap-0')).getByTitle('0.11917695')).toHaveTextContent(/^11\.9 %$/);
    expect(cells.getByTestId('capacity-gap-1')).toHaveTextContent(/^different timebases \(not converted\)$/);
    expect(cells.getByTestId('capacity-gap-2')).toHaveTextContent(/^—$/);
    expect(cells.getByTestId('capacity-ratio-sustained')).toHaveTextContent(/^different timebases \(not converted\)$/);
    expect(cells.getByTestId('capacity-ratio-planning')).toHaveTextContent(/^—$/);
  });

  it('step headings name the whole once', async () => {
    renderPage();
    await firstRow();
    expect(screen.getByRole('columnheader', { name: 'Nameplate − Demonstrated' })).toHaveTextContent('% of Nameplate');
    expect(screen.getByRole('columnheader', { name: 'Sustained ÷ Nameplate' })).not.toHaveTextContent('% of');
    for (const cell of screen.getAllByRole('cell')) expect(cell).not.toHaveTextContent('% of');
  });

  it('truncation is the warning note above the table', async () => {
    renderPage();
    const note = await screen.findByTestId('capacity-gap-truncated');
    expect(note).toHaveAttribute('role', 'status');
    expect(note).toHaveTextContent(/^Only the first 200 profiles are shown: choose units or products to narrow the report\.$/);
    expect(note.compareDocumentPosition(screen.getByRole('table')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('title for screen readers, one help button', async () => {
    renderPage();
    await firstRow();
    const card = screen.getByTestId('capacity-gap-card');
    expect(within(card).getByRole('heading', { level: 2, name: 'Approved rates and gaps' })).toHaveClass('sr-only');
    expect(screen.getAllByRole('button', { name: /^About / }).map((button) => button.getAttribute('aria-label'))).toEqual(['About this card: Approved rates and gaps']);
  });

  it('help dialog parts in order', async () => {
    renderPage();
    await firstRow();
    await userEvent.click(screen.getByRole('button', { name: 'About this card: Approved rates and gaps' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual([
      'What it shows',
      'How the figures fit together',
      'Figures',
      'Where the figures lead',
      'As of and approval',
      'When figures are missing',
      'Data basis',
    ]);
    expect(dialog).toHaveTextContent('as of 19 Oct 11:30');
  });

  it('product opens its profile for analysis roles', async () => {
    renderPage();
    await firstRow();
    expect(screen.getByRole('link', { name: 'HDPE-A' })).toHaveAttribute('href', '/planning/profiles/p1');
  });

  it('product is text for operators', async () => {
    actAs('operator');
    renderPage();
    const cells = await firstRow();
    expect(cells.getByText('HDPE-A')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'HDPE-A' })).toBeNull();
  });

  it('mode label', async () => {
    report.mode = 'startup';
    renderPage();
    const cells = await firstRow();
    expect(cells.getByRole('link', { name: 'HDPE-A (Startup)' })).toBeInTheDocument();
  });

  it('unit column only with several units in scope', async () => {
    renderPage('', ['u1']);
    await firstRow();
    expect(screen.queryByRole('columnheader', { name: 'Unit' })).toBeNull();
  });

  it('unit column with all units of a plant with several', async () => {
    env.units = [{ id: 'u1', name: 'Reactor 1' }, { id: 'u2', name: 'Reactor 2' }];
    renderPage('', []);
    await firstRow();
    expect(screen.getByRole('columnheader', { name: 'Unit' })).toBeInTheDocument();
  });

  it('foot strip states the instant read, no Next', async () => {
    renderPage();
    expect(screen.queryByTestId('capacity-foot-strip')).toBeNull();
    const strip = await screen.findByTestId('capacity-foot-strip');
    expect(strip).toHaveTextContent(/^Approved rates in force at 19 Oct 2026 11:30$/);
    expect(within(strip).queryByRole('link', { name: /Next:/ })).toBeNull();
  });

  it('sends units, products and the as-of instant to the server', async () => {
    renderPage('?products=pr1&asOf=2026-10-19');
    await firstRow();
    const request = urls.find((url) => url.pathname.endsWith('/reports/capacity-gap'));
    expect(request?.searchParams.getAll('unitIds')).toEqual(['u1']);
    expect(request?.searchParams.getAll('productIds')).toEqual(['pr1']);
    // 00:00 Tehran (UTC+03:30) on the chosen plant date
    expect(request?.searchParams.get('at')).toBe('2026-10-18T20:30:00.000Z');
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
