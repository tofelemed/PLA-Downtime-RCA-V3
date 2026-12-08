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
const usd = (amount: string) => ({ currency: 'USD', amount, nativeAmount: amount, status: 'valued', fxProvisional: false, reasons: [] });
const part = (key: string, amount: string) => ({ key, currencies: [{ ...usd(amount), lines: 1 }], quantities: [{ uom: 't', quantity: '1' }] });

function lossValue(url: URL): object {
  const byComponent = url.searchParams.get('groupBy') === 'component';
  return {
    metric: url.searchParams.get('metric'), label: 'Commercial opportunity (contribution margin)', defaultView: false, valuationStatus: 'provisional', approvedPeriods: 40, periods: 43, ledger: url.searchParams.get('ledger') ?? 'plan', basis: 'b',
    groups: byComponent ? [] : [{ key: 'u1', currencies: [usd('1500')], unvalued: [] }, { key: 'u2', currencies: [usd('2000')], unvalued: [] }],
    total: { key: 'total', currencies: [usd(byComponent ? '12700' : '3500')], unvalued: [] },
    components: byComponent ? [part('lost_contribution', '12400'), part('rework_cost', '300')] : null,
    calculationRunIds: ['run-1'],
    plantTotal: { countedUnitIds: ['u1'], leftOutUnitIds: ['u2'], basis: 'flagged', countedFeedsCounted: [] },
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

  it('one help button per card, named in the band\'s words', async () => {
    open(`/pla-analytics/valuation?${WINDOW}`);
    const card = await screen.findByTestId('report-loss-value');
    expect(helpButtons(card)).toEqual(['About this card: Loss value · Contribution margin']);
    expect(within(card).getByRole('heading', { level: 2 })).toHaveClass('sr-only');
    expect(await within(card).findByRole('columnheader', { name: 'Value (USD) · Contribution margin' })).toBeInTheDocument();
    fireEvent.change(select(), { target: { value: 'economic_impact' } });
    const economic = await screen.findByTestId('report-economic-breakdown');
    expect(helpButtons(economic)).toEqual(['About this card: Economic impact by component']);
  });

  it('economic view sends groupBy=component and shows the server total', async () => {
    open(`/pla-analytics/valuation?${WINDOW}&valuation=economic_impact&ledger=capacity`);
    const card = await screen.findByTestId('report-economic-breakdown');
    const total = await within(card).findByTestId('breakdown-total');
    expect(total.closest('tfoot')).not.toBeNull();
    expect(total).toHaveTextContent('Total (2 components)12,700.00');
    expect(within(card).getByRole('columnheader', { name: 'Value (USD) · Economic impact' })).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: 'Rework cost' }).getAttribute('href')).toContain('periods=quality');
    await waitFor(() => expect(reads().length).toBeGreaterThan(0));
    for (const url of reads()) {
      expect(url.searchParams.get('groupBy')).toBe('component');
      expect(url.searchParams.get('metric')).toBe('economic_impact');
      expect(url.searchParams.get('ledger')).toBe('capacity');
    }
  });

  it('unit rows open their loss events', async () => {
    open(`/pla-analytics/valuation?${WINDOW}`);
    const card = await screen.findByTestId('report-loss-value');
    const link = await within(card).findByRole('link', { name: 'Unit u1' });
    expect(link.getAttribute('href')).toContain('units=u1');
    expect(link.getAttribute('href')).toContain('breakdown=loss-events');
    expect(within(card).getByTestId('report-value-total')).toHaveTextContent('Total (2 units)3,500.00');
  });

  it('says which units the total counts when a unit is left out (P5 review M4)', async () => {
    open(`/pla-analytics/valuation?${WINDOW}`);
    const card = await screen.findByTestId('report-loss-value');
    expect(await within(card).findByTestId('plant-total-note')).toHaveTextContent('Plant total counts u1. u2 feed them and are not added.');
  });

  it('foot strip and the declared plant', async () => {
    const computed = open(`/pla-analytics/valuation?${WINDOW}`);
    await screen.findByTestId('report-loss-value');
    expect(within(screen.getByTestId('pla-foot-strip')).getByRole('link', { name: /^Next: Capacity gap/ })).toBeInTheDocument();
    expect(within(screen.getByTestId('analytics-filters')).getByRole('group', { name: 'Ledger' })).toBeInTheDocument();
    computed.unmount();
    client.clear();
    mode.isDeclared = true;
    open(`/pla-analytics/valuation?${WINDOW}`);
    const card = await screen.findByTestId('report-loss-value');
    expect(within(screen.getByTestId('pla-foot-strip')).queryByRole('link', { name: /^Next: / })).toBeNull();
    expect(within(screen.getByTestId('analytics-filters')).queryByRole('group', { name: 'Ledger' })).toBeNull();
    await userEvent.click(within(card).getByRole('button', { name: /^About this card: Loss value/ }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading', { level: 3, name: 'Declared accounting' })).toBeInTheDocument();
    expect(within(dialog).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent).at(-1)).toBe('Data basis');
    expect(dialog).not.toHaveTextContent(/page header|follows the choice/);
  });
});
