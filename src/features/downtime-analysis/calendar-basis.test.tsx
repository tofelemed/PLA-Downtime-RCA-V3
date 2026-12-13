import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, renderHook, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import type { CalendarBasisView, KpiAggregateView } from '@/api/v2/types/reports';
import { EventHubEnvContext, type EventHubEnv } from '@/features/event-hub/use-event-hub-env';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { useDowntimeBundle } = await import('./hooks/use-downtime-bundle');
const { KpiSummary } = await import('./components/kpi-summary');
const { CalendarBasisSection } = await import('./components/calendar-basis-section');
const { pageBundleQuery } = await import('./model/bundle-views');
const { parseFilters } = await import('./model/downtime-filters');
const { CALENDAR_BASIS_BADGE, CALENDAR_TILES, INCOMPLETE_EXTRA, reasonText, tileInfo } = await import('./model/kpi-display');

const SEARCH = 'window=7d&units=u1&units=u2';
const FILTERS = parseFilters(new URLSearchParams(SEARCH), Date.parse('2026-10-19T09:00:00.000Z'));

const kpi = (metric: string, value: string | null, basis: 'calculated' | 'calendar', unit = 's'): KpiAggregateView => ({
  metric, numerator: value, denominator: null, value, unit, quality: value === null ? 'unavailable' : 'ok', reason: value === null ? 'no_failures' : null, rows: 1, missing: 0, basis,
});

const CALENDAR: CalendarBasisView = {
  basis: 'calendar',
  label: 'Calendar basis — no plan or calendar for these units/days',
  timezone: 'Asia/Tehran',
  operationalDayStart: '06:00:00',
  omitted: null,
  units: [{
    unitId: 'u2', unitName: 'Blow moulding',
    days: [{ localDate: '2026-10-18', from: '2026-10-18T02:30:00.000Z', to: '2026-10-19T02:30:00.000Z' }],
    kpis: [],
  }],
  total: [
    kpi('calendar_availability', '0.9166666667', 'calendar', 'ratio'),
    kpi('downtime_total', '10800', 'calendar'),
    kpi('downtime_unplanned', '7200', 'calendar'),
    kpi('stop_count', '2', 'calendar', 'count'),
    kpi('mtbf', null, 'calendar'),
  ],
};

const body = (calendarBasis: CalendarBasisView | undefined) => ({
  data: {
    includeMicroStops: false, scheduleClass: null, views: [], calculationRunIds: ['run-1'],
    summary: [kpi('downtime_total', '3600', 'calculated'), kpi('stop_count', '1', 'calculated', 'count')],
    ...(calendarBasis ? { calendarBasis } : {}),
  },
  calculationRunId: 'run-1', policyVersion: null, dataQuality: { missingCount: 0, provisionalCount: 0 },
  coverage: { from: FILTERS.from, to: FILTERS.to, ratio: 0.5 }, isProvisional: false, asOf: '2026-10-19T09:00:00.000Z', scope: { tenantId: 'tenant-a' },
});

const ENV: EventHubEnv = {
  tenantId: 'tenant-a', timezone: 'Asia/Tehran', timezoneIsFallback: false, units: [], unitsLoading: false, reasonCodes: [], allReasonCodes: [],
  unitName: () => 'HDPE Extruder 1', reasonName: () => '—',
};

let client: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => (
  <MemoryRouter initialEntries={[`/downtime?${SEARCH}`]}>
    <QueryClientProvider client={client}>
      <EventHubEnvContext.Provider value={ENV}>{children}</EventHubEnvContext.Provider>
    </QueryClientProvider>
  </MemoryRouter>
);

function serve(calendarBasis: CalendarBasisView | undefined) {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body(calendarBasis)), { status: 200, headers: { 'Content-Type': 'application/json' } })));
}

const NOT_CONFIGURED = {
  code: 'POLICY_NOT_APPROVED',
  message: 'OEE rules is not configured: no approved version is in force. Sign off a version in Plant settings.',
  details: { kind: 'oee_policy', unitId: 'u2' },
};

function serveError(status: number, envelope: Record<string, unknown>) {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(envelope), { status, headers: { 'Content-Type': 'application/json' } })));
}

async function renderSummary() {
  const { result } = renderHook(() => useDowntimeBundle(pageBundleQuery(FILTERS, 'overview', null), 'Asia/Tehran'), { wrapper });
  await waitFor(() => expect(result.current.data).toBeDefined());
  render(<KpiSummary bundle={result.current} filters={FILTERS} />, { wrapper });
}

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
});
afterEach(() => vi.unstubAllGlobals());

describe('Downtime KPIs on calendar basis (plan 2.3)', () => {
  it('shows the calendar-basis badge, the units/days and the server figures apart from the calculated tiles', async () => {
    serve(CALENDAR);
    await renderSummary();
    const section = screen.getByTestId('calendar-basis');
    expect(within(section).getByTestId('calendar-basis-badge')).toHaveTextContent(CALENDAR_BASIS_BADGE);
    // owner 13 Dec 2026: the units and their days are the badge's hover, no text rows
    expect(within(section).getByTestId('calendar-basis-badge')).toHaveAttribute('data-units', 'Blow moulding: 18 Oct 2026');
    expect(within(section).getByTestId('calendar-basis-badge')).not.toHaveAttribute('title', expect.stringContaining('default OEE policy'));
    const tiles = within(section).getByTestId('calendar-basis-tiles');
    expect(within(tiles).getByTestId('kpi-calendar-calendar_availability')).toHaveTextContent('91.7 %');
    expect(within(tiles).getByTestId('kpi-calendar-calendar_availability-card')).toHaveAccessibleDescription(expect.stringContaining('not ISO 22400 availability'));
    // page 13 ruling 10: the calendar basis is explained in the summary's help, not behind tile ⓘ
    expect(screen.queryByRole('button', { name: 'About Calendar availability' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'About Calendar basis' })).toBeNull();
    expect(section).not.toHaveTextContent('Computed from the stops over 24 h');
    expect(within(tiles).getByTestId('kpi-calendar-stop_count')).toHaveAttribute('data-value', '2');
    expect(within(tiles).getByTestId('kpi-calendar-mtbf-card')).toHaveAccessibleDescription(expect.stringMatching(/^Not available: No failures in the window\./));
    expect(within(within(tiles).getByTestId('kpi-calendar-mtbf-card')).getByTestId('kpi-card-value')).toHaveTextContent(/^—$/);
    expect(tileInfo(CALENDAR_TILES[4], { quality: 'unavailable', reason: 'no_failures' } as KpiAggregateView)).toContain(reasonText('no_failures') ?? '-');
    // the calculated tiles keep the run-based values: nothing is added up in the browser
    // P4 follow-up 2: one tile per id on the card; the calendar tiles carry their own ids
    expect(within(screen.getByTestId('kpi-summary')).getAllByTestId('kpi-downtime_total')).toHaveLength(1);
    expect(screen.getByTestId('kpi-downtime_total')).toHaveAttribute('data-value', '3600');
    expect(within(tiles).getByTestId('kpi-calendar-downtime_total')).toHaveAttribute('data-value', '10800');
  });

  it('a unit without approved OEE rules: "Plant rule not configured" with the rule named, no unit and no figure (owner N4)', async () => {
    serveError(422, NOT_CONFIGURED);
    const { result } = renderHook(() => useDowntimeBundle(pageBundleQuery(FILTERS, 'overview', null), 'Asia/Tehran'), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    render(<KpiSummary bundle={result.current} filters={FILTERS} />, { wrapper });
    const card = screen.getByTestId('kpi-summary');
    expect(card).toHaveTextContent('Plant rule not configured');
    expect(card).toHaveTextContent('OEE rules is not configured');
    expect(within(card).getByTestId('plant-rule-link')).toHaveAttribute('href', '/setup/loss-accounting#plant-rule-oee_policy');
    expect(screen.queryByTestId('calendar-basis-badge')).toBeNull();
    expect(card.querySelector('[data-value]')).toBeNull();
  });

  it('no section when every unit/day is calculated, or when the server is older', async () => {
    serve({ ...CALENDAR, units: [] });
    await renderSummary();
    expect(screen.queryByTestId('calendar-basis')).toBeNull();
    const { container } = render(<CalendarBasisSection calendar={undefined} filters={FILTERS} />, { wrapper });
    expect(container).toBeEmptyDOMElement();
  });

  it('says why the calendar basis is left out under a filter only calculated periods carry, as a line of the summary\'s "!"', async () => {
    serve({ ...CALENDAR, omitted: 'approved_only', units: [] });
    await renderSummary();
    expect(screen.getByTestId('kpi-summary-notices')).toHaveAccessibleName(expect.stringContaining('“Approved only” counts calculated periods only.'));
    expect(screen.queryByTestId('calendar-basis-badge')).toBeNull();
  });

  it('the incomplete-card clause points to the calendar basis in the Downtime summary (page 13 ruling 11)', () => {
    expect(INCOMPLETE_EXTRA).toBe('units and days without a plan or calendar are on calendar basis in the Downtime summary');
  });
});
