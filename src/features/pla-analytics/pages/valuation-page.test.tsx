import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';
import { configureV2Session } from '@/api/v2/config';
import { PLA_PAGES } from '@/features/analysis-navigation/analysis-pages';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));
vi.mock('@/features/event-hub/event-hub-env', () => ({ EventHubEnvProvider: ({ children }: { children: ReactNode }) => children }));
vi.mock('@/features/event-hub/use-event-hub-env', () => ({
  useEventHubEnv: () => ({ tenantId: 'tenant-a', timezone: 'Asia/Tehran', timezoneIsFallback: false, units: [{ id: 'u1' }, { id: 'u2' }], unitsLoading: false, allReasonCodes: [], reasonCodes: [], unitName: (id: string) => `Unit ${id}`, reasonName: (id: string) => id }),
}));
vi.mock('@/api/v2/queries/plant-clock', async () => (await import('@/test/plant-clock-view')).plantClockModuleMock());
const mode = vi.hoisted(() => ({ isDeclared: false }));
vi.mock('@/features/accounting-mode/use-loss-accounting-mode', () => ({ useLossAccountingMode: () => ({ isDeclared: mode.isDeclared, anyDeclared: mode.isDeclared, isDay: mode.isDeclared, isLoading: false }) }));

const { PlaAnalyticsPage } = await import('../pla-analytics-page');
const FROM = '2026-10-11T02:30:00.000Z';
const TO = '2026-11-10T02:30:00.000Z';
const WINDOW = `from=${FROM}&to=${TO}&window=Last 30 days`;
const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
const usd = (amount: string) => ({ currency: 'USD', amount, status: 'valued', reasons: [] });
const part = (key: string, amount: string) => ({ key, currencies: [{ ...usd(amount), lines: 1 }], quantities: [{ uom: 't', quantity: '1' }] });

function lossValue(url: URL): object {
  const byComponent = url.searchParams.get('groupBy') === 'component';
  return {
    metric: url.searchParams.get('metric'), label: 'Commercial opportunity (contribution margin)', defaultView: false, valuationStatus: 'provisional', approvedPeriods: 40, periods: 43, ledger: url.searchParams.get('ledger') ?? 'plan', basis: 'b',
    groups: byComponent ? [] : [{ key: 'u1', currencies: [usd('1500')], unvalued: [] }, { key: 'u2', currencies: [usd('2000')], unvalued: [] }],
    total: { key: 'total', currencies: [usd(byComponent ? '12700' : '3500')], unvalued: [] },
    components: byComponent ? [part('lost_contribution', '12400'), part('rework_cost', '300')] : null,
    calculationRunIds: ['run-1'],
    plantTotal: { countedUnitIds: ['u1'], leftOutUnitIds: ['u2'], basis: 'flagged', countedFeedsCounted: [], upstreamUnitIds: ['u2'] },
  };
}
const envelope = (data: unknown) => ({ data, asOf: TO, calculationRunId: null, policyVersion: 'valuation_basis@3', scope: { tenantId: 'tenant-a' }, coverage: { from: FROM, to: TO, ratio: 0.98 }, dataQuality: { missingCount: 1, provisionalCount: 1 }, isProvisional: true });

describe('Page 7 — Loss valuation (D12, rulings 1–20)', () => {
  let client: QueryClient;
  let fetchMock: ReturnType<typeof vi.fn>;
  const reads = () => fetchMock.mock.calls.map(([input]) => new URL(String(input))).filter((url) => url.pathname.endsWith('/reports/loss-value'));
  const open = (path: string) =>
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>{PLA_PAGES.map((page) => <Route key={page.path} path={page.path} element={<PlaAnalyticsPage />} />)}</Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
  const select = () => within(screen.getByTestId('analytics-filters')).getByLabelText('Valuation view');
  const helpButtons = (card: HTMLElement) => within(card).getAllByRole('button', { name: /^About / }).map((button) => button.getAttribute('aria-label'));
  beforeEach(() => {
    mode.isDeclared = false;
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
    fetchMock = vi.fn(async (input: string) => {
      const url = new URL(input);
      if (url.pathname.endsWith('/reports/loss-value')) return json(envelope(lossValue(url)));
      return json({ items: [], nextCursor: null, asOf: TO, scope: { tenantId: 'tenant-a' } });
    });
    vi.stubGlobal('fetch', fetchMock);
    // the chart's ResponsiveContainer measures its box
    vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  });
  afterEach(() => {
    client.clear();
    vi.unstubAllGlobals();
  });

  it('band select named by its options', async () => {
    open(`/pla-analytics/valuation?${WINDOW}`);
    await screen.findByTestId('report-loss-value');
    expect(select()).toHaveValue('margin');
    expect(within(select()).getAllByRole('option').map((option) => option.textContent)).toEqual(['Contribution margin', 'Standard cost', 'Operational cost', 'Economic impact components']);
    expect(screen.getByText('Valuation view', { selector: 'label' })).toHaveClass('sr-only');
    expect(screen.queryByText('Valuation basis')).toBeNull();
  });

  it('one help button per card, the card title beside it; the value heading names the currency once', async () => {
    open(`/pla-analytics/valuation?${WINDOW}`);
    const card = await screen.findByTestId('report-loss-value');
    expect(helpButtons(card)).toEqual(['About this card: Loss value by unit']);
    expect(within(card).getByRole('heading', { level: 2, name: 'Loss value by unit' })).not.toHaveClass('sr-only');
    expect(await within(card).findByRole('columnheader', { name: 'Value (USD)' })).toBeInTheDocument();
    fireEvent.change(select(), { target: { value: 'economic_impact' } });
    const economic = await screen.findByTestId('report-economic-breakdown');
    expect(helpButtons(economic)).toEqual(['About this card: Economic impact by component']);
  });

  it('KPI cards: the server total in USD, the unvalued quantity and the period counts, each opening its rows', async () => {
    open(`/pla-analytics/valuation?${WINDOW}`);
    const card = await screen.findByTestId('report-loss-value');
    const total = await within(card).findByTestId('valuation-kpi-total');
    expect(total).toHaveTextContent('Loss value3,500 USD');
    expect(total.getAttribute('href')).toContain('breakdown=loss-events');
    expect(within(card).getByTestId('valuation-kpi-unvalued')).toHaveTextContent('Unvalued loss—');
    expect(within(card).getByTestId('valuation-kpi-periods')).toHaveTextContent('Periods43');
    const approved = within(card).getByTestId('valuation-kpi-approved');
    expect(approved).toHaveTextContent('Approved periods40');
    expect(approved.getAttribute('href')).toContain('/pla-analytics/reconciliation');
    expect(approved.getAttribute('href')).toContain('periods=approved');
    // the chart is lazy-loaded (recharts chunk)
    expect(await within(card).findByTestId('valuation-chart', undefined, { timeout: 10000 })).toBeInTheDocument();
  });

  it('a total with no price reads "Not valued", never 0, with its reason on hover; nothing drawn', async () => {
    const unvalued = { currency: 'USD', amount: null, status: 'unvalued', reasons: ['demand_status_missing'] };
    fetchMock.mockImplementation(async (input: string) => {
      const url = new URL(input);
      if (!url.pathname.endsWith('/reports/loss-value')) return json({ items: [], nextCursor: null, asOf: TO, scope: { tenantId: 'tenant-a' } });
      const data = { ...lossValue(url), groups: [], total: { key: 'total', currencies: [unvalued], unvalued: [{ uom: 't', quantity: '13.5', seconds: '0' }] }, components: [{ key: 'unvalued', currencies: [{ ...unvalued, lines: 2 }], quantities: [{ uom: 't', quantity: '13.5' }] }] };
      return json(envelope(data));
    });
    open(`/pla-analytics/valuation?${WINDOW}&valuation=economic_impact`);
    const card = await screen.findByTestId('report-economic-breakdown');
    const total = await within(card).findByTestId('valuation-kpi-total');
    expect(total).toHaveTextContent('Economic impactNot valued');
    expect(within(total).getByRole('tooltip')).toHaveTextContent(/^Not valued \(/);
    expect(within(card).getByTestId('valuation-kpi-unvalued')).toHaveTextContent('13.5 t');
    expect(within(card).getByTestId('report-value-not-valued')).toBeInTheDocument();
    expect(within(card).getByRole('columnheader', { name: 'Notes' })).toBeInTheDocument();
    expect(within(card).queryByTestId('valuation-chart')).toBeNull();
  });

  it('economic view sends groupBy=component and shows the server total', async () => {
    open(`/pla-analytics/valuation?${WINDOW}&valuation=economic_impact&ledger=capacity`);
    const card = await screen.findByTestId('report-economic-breakdown');
    const total = await within(card).findByTestId('breakdown-total');
    expect(total.closest('tfoot')).not.toBeNull();
    expect(total).toHaveTextContent('Total (2 components)12,700');
    expect(within(card).getByRole('columnheader', { name: 'Value (USD)' })).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: 'Rework cost' }).getAttribute('href')).toContain('periods=quality');
    await waitFor(() => expect(reads().length).toBeGreaterThan(0));
    for (const url of reads()) {
      expect(url.searchParams.get('groupBy')).toBe('component');
      expect(url.searchParams.get('metric')).toBe('economic_impact');
      expect(url.searchParams.get('ledger')).toBe('capacity');
    }
  });

  it('unit rows open their loss events, the whole row', async () => {
    open(`/pla-analytics/valuation?${WINDOW}`);
    const card = await screen.findByTestId('report-loss-value');
    const link = await within(card).findByRole('link', { name: 'Unit u1' });
    expect(link.getAttribute('href')).toContain('units=u1');
    expect(link.getAttribute('href')).toContain('breakdown=loss-events');
    expect(within(card).getByTestId('report-value-total')).toHaveTextContent('Total (2 units)3,500');
    expect(within(card).getAllByTestId('report-value-row').map((row) => row.getAttribute('data-key'))).toEqual(['u2', 'u1']);
  });

  it('ONE "!" per card: which units the total counts is a line of it (P5 review M4)', async () => {
    open(`/pla-analytics/valuation?${WINDOW}`);
    const card = await screen.findByTestId('report-loss-value');
    const glyph = await within(card).findByTestId('card-notices');
    expect(glyph.getAttribute('aria-label')).toContain('Plant total counts u1. u2 feeds it and is not added.');
    expect(within(card).queryByTestId('plant-total-note')).toBeNull();
    expect(within(card).queryByTestId('snapshot-incomplete')).toBeNull();
  });

  it('no foot strip; the declared plant', async () => {
    const computed = open(`/pla-analytics/valuation?${WINDOW}`);
    await screen.findByTestId('report-loss-value');
    expect(screen.queryByTestId('pla-foot-strip')).toBeNull();
    expect(screen.queryByRole('link', { name: /^Next: / })).toBeNull();
    expect(within(screen.getByTestId('analytics-filters')).getByRole('group', { name: 'Ledger' })).toBeInTheDocument();
    computed.unmount();
    client.clear();
    mode.isDeclared = true;
    open(`/pla-analytics/valuation?${WINDOW}`);
    const card = await screen.findByTestId('report-loss-value');
    expect(within(screen.getByTestId('analytics-filters')).queryByRole('group', { name: 'Ledger' })).toBeNull();
    await userEvent.click(within(card).getByRole('button', { name: /^About this card: Loss value/ }));
    const dialog = await screen.findByRole('dialog');
    // owner 13 Dec 2026: the "?" holds the formula and the essential rule only
    expect(within(dialog).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['Formula', 'Rule']);
    expect(dialog).toHaveTextContent('share of the day’s shortfall');
    expect(dialog).toHaveTextContent('never added together');
    expect(dialog).not.toHaveTextContent(/page header|follows the choice/);
  });
});
