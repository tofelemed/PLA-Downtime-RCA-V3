import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { TooltipProvider } from '@/components/ui/tooltip';
import { actAs } from '@/test/acting-user';
import { jsonResponse, stubV2Fetch, type V2Call } from '@/test/v2-fetch';
import { parseScope } from '@/features/pla-analytics/model/analytics-scope';
import { ReportChrome } from '@/features/pla-analytics/components/report-chrome';
import { AnalysisSnapshotContext } from '@/features/analysis-navigation/analysis-snapshot-context';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null, loading: false }) }));
vi.mock('@/features/event-hub/use-event-hub-env', () => ({ useEventHubEnv: () => ({ tenantId: 'tenant-a', timezone: 'UTC', timezoneIsFallback: false }) }));
vi.mock('@/api/v2/queries/month-close', () => ({ useMonthClose: () => ({ data: undefined }) }));
vi.mock('../components/report-export-bar', () => ({ ReportExportBar: () => null }));
vi.mock('../components/loss-breakdown-cards', () => ({ LossBreakdownCards: () => null }));
vi.mock('./production-table', () => ({ ProductionTable: () => null }));
vi.mock('./event-status-card', () => ({ EventStatusCard: () => null }));

const { DailyReport } = await import('./daily-report');

const kpi = (metric: string, value: string, quality = 'ok') => ({ metric, value, quality, reason: null, numerator: null, denominator: null });
let oeeQuality = 'ok';

function oee(call: V2Call): Response | undefined {
  if (!call.url.pathname.includes('/reports/oee')) return undefined;
  return jsonResponse(200, {
    data: { label: 'Operational OEE (ISO 22400)', total: [kpi('availability', '0.9'), kpi('performance', '0.95'), kpi('quality', '0.94'), kpi('oee', '0.8', oeeQuality)], calculationRunIds: ['r1'] },
    asOf: '2026-10-18T07:30:00Z',
    isProvisional: true,
    coverage: { ratio: 1 },
    dataQuality: { missingCount: 0 },
    policyVersion: ['oee-operational@1'],
  });
}

/** The demo plant under Approved only: every period a calculated draft (UI review 40.4). */
function demoOee(call: V2Call): Response | undefined {
  if (!call.url.pathname.includes('/reports/oee')) return undefined;
  const none = (metric: string) => ({ metric, value: null, quality: 'unavailable', reason: 'no_approved_periods', numerator: null, denominator: null });
  return jsonResponse(200, {
    data: { label: 'Operational OEE (ISO 22400)', total: ['availability', 'performance', 'quality', 'oee'].map(none), calculationRunIds: [] },
    asOf: '2026-10-18T07:30:00Z',
    isProvisional: false,
    coverage: { ratio: 0 },
    dataQuality: { missingCount: 180, provisionalCount: 0 },
    policyVersion: null,
  });
}

function renderDaily(approvedOnly = true) {
  const scope = { ...parseScope(new URLSearchParams('from=2026-10-17T00:00:00.000Z&to=2026-10-18T00:00:00.000Z'), 0), approvedOnly };
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <TooltipProvider>
        <MemoryRouter>
          <AnalysisSnapshotContext.Provider value={{ scopeLabel: 'All units', timezone: 'UTC', timezoneIsFallback: false }}>
            <ReportChrome approvedOnly={approvedOnly}>
              <DailyReport scope={scope} dayStart="06:00" />
            </ReportChrome>
          </AnalysisSnapshotContext.Provider>
        </MemoryRouter>
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

describe('DailyReport OEE', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    oeeQuality = 'ok';
  });

  it('shows the figures in the order OEE, Availability, Performance, Quality', async () => {
    actAs('viewer');
    stubV2Fetch(oee);
    renderDaily();
    const card = await screen.findByTestId('dashboard-oee-operational');
    await waitFor(() => expect(within(card).getAllByTestId('oee-tile-value')).toHaveLength(4));
    const order = [...card.querySelectorAll('[data-testid$="-tile"]')].map((tile) => tile.getAttribute('data-testid'));
    expect(order).toEqual(['dashboard-oee-operational-tile', 'dashboard-oee-availability-tile', 'dashboard-oee-performance-tile', 'dashboard-oee-quality-tile']);
  });

  it('Provisional: a marker on the figure the server marks provisional only; Approved only: none', async () => {
    actAs('viewer');
    oeeQuality = 'provisional';
    stubV2Fetch(oee);
    const view = renderDaily(false);
    const card = await screen.findByTestId('dashboard-oee-operational');
    await waitFor(() => expect(within(card).getAllByTestId('provisional-mark')).toHaveLength(1));
    expect(within(card).getByTestId('dashboard-oee-operational-tile')).toContainElement(within(card).getByTestId('provisional-mark'));
    view.unmount();
    renderDaily(true);
    const approved = await screen.findByTestId('dashboard-oee-operational');
    await waitFor(() => expect(within(approved).getAllByTestId('oee-tile-value')).toHaveLength(4));
    expect(approved).not.toHaveTextContent(/Provisional/);
  });

  it('shows the four operational OEE tiles in a card titled "OEE" (no "Operational", "(ISO 22400)" or Provisional chip), and never asks for the reconciled OEE', async () => {
    actAs('viewer');
    const calls = stubV2Fetch(oee);
    const scope = parseScope(new URLSearchParams('from=2026-10-17T00:00:00.000Z&to=2026-10-18T00:00:00.000Z'), 0);
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <TooltipProvider>
          <MemoryRouter>
            <ReportChrome>
              <DailyReport scope={scope} dayStart="06:00" />
            </ReportChrome>
          </MemoryRouter>
        </TooltipProvider>
      </QueryClientProvider>,
    );
    const card = await screen.findByTestId('dashboard-oee-operational');
    await waitFor(() => expect(within(card).getAllByTestId('oee-tile-value')).toHaveLength(4));
    expect(within(card).getAllByText('OEE').length).toBeGreaterThan(0);
    expect(card).not.toHaveTextContent(/Operational|ISO 22400|Provisional/);
    for (const id of ['operational', 'availability', 'performance', 'quality']) expect(within(card).getByTestId(`dashboard-oee-${id}-tile`)).toBeInTheDocument();
    expect(screen.queryByTestId('dashboard-oee-reconciled-tile')).toBeNull();
    const oeeCalls = calls.filter((call) => call.url.pathname.includes('/reports/oee'));
    expect(oeeCalls.length).toBeGreaterThan(0);
    expect(oeeCalls.map((call) => call.url.searchParams.get('policy'))).not.toContain('reconciled');
  });

  it('approved only on calculated drafts: the "!" says "approved"; each card reads "—" with its reason on hover (UI review 40.4, owner P01)', async () => {
    actAs('viewer');
    stubV2Fetch(demoOee);
    renderDaily(true);
    const card = await screen.findByTestId('dashboard-oee-operational');
    const glyph = await within(card).findByTestId('snapshot-incomplete');
    expect(glyph).toHaveAccessibleName(/0 % of periods approved \(180 periods not approved yet\)/);
    expect(card).not.toHaveTextContent(/periods calculated|No calculated periods/);
    expect(within(card).queryByTestId('kpi-shared-reason')).toBeNull();
    const values = within(card).getAllByTestId('kpi-card-value');
    expect(values.map((value) => value.textContent)).toEqual(['—', '—', '—', '—']);
  });

  it('the figures are KPI cards: label, icon and value, the meaning on hover; no link and no "?" of their own (owner P01)', async () => {
    actAs('viewer');
    stubV2Fetch(oee);
    renderDaily();
    const card = await screen.findByTestId('dashboard-oee-operational');
    await waitFor(() => expect(within(card).getAllByTestId('oee-tile-value')).toHaveLength(4));
    const availability = within(card).getByTestId('dashboard-oee-availability-tile');
    expect(availability.tagName).toBe('DIV');
    expect(within(availability).getByRole('tooltip')).toHaveTextContent('Run time ÷ planned production time');
    expect(within(card).queryAllByRole('link')).toHaveLength(0);
    expect(within(card).getAllByRole('button', { name: /^About this card/ })).toHaveLength(1);
  });
});
