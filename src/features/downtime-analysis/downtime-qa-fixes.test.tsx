import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import type { KpiAggregateView } from '@/api/v2/types/reports';
import { EventHubEnvContext, type EventHubEnv } from '@/features/event-hub/use-event-hub-env';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ session: { tenant: { id: 'tenant-a' } } }) }));
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { useDowntimeBundle } = await import('./hooks/use-downtime-bundle');
const { useDowntimeFilters } = await import('./hooks/use-downtime-filters');
const { useControllableView } = await import('./hooks/use-controllable-view');
const { KpiSummary } = await import('./components/kpi-summary');
const { pageBundleQuery } = await import('./model/bundle-views');
const { parseFilters } = await import('./model/downtime-filters');
const { reasonText } = await import('./model/kpi-display');

const ENV: EventHubEnv = {
  tenantId: 'tenant-a', timezone: 'Asia/Tehran', timezoneIsFallback: false, units: [], unitsLoading: false, reasonCodes: [], allReasonCodes: [],
  unitName: () => 'HDPE Extruder 1', reasonName: () => '—',
};

const SEARCH = 'from=2026-10-17T02:30:00.000Z&to=2026-10-18T02:30:00.000Z&window=Chosen%20dates&units=u1&class=planned';
const FILTERS = parseFilters(new URLSearchParams(SEARCH), 0);

const tile = (metric: string, value: string | null, reason: string | null = null): KpiAggregateView => ({
  metric, numerator: value, denominator: null, value, unit: 's', quality: reason ? 'unavailable' : 'ok', reason, rows: 2, missing: 0,
} as KpiAggregateView);

const bundleBody = {
  data: {
    includeMicroStops: false, scheduleClass: 'planned', views: [], calculationRunIds: ['run-1'],
    summary: [tile('downtime_total', '0'), tile('stop_count', '0'), tile('scheduled_availability', null, 'not_by_schedule_class'), tile('coded_downtime_ratio', null, 'not_by_schedule_class')],
  },
  calculationRunId: 'run-1', policyVersion: null, dataQuality: { missingCount: 0, provisionalCount: 0 },
  coverage: { from: FILTERS.from, to: FILTERS.to, ratio: 1 }, isProvisional: false, asOf: '2026-10-19T09:00:00.000Z', scope: { tenantId: 'tenant-a' },
};

describe('Downtime QA audit fixes (F1, F2, L15)', () => {
  let urls: URL[];
  let client: QueryClient;
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={[`/downtime/causes?${SEARCH}&analysis=reasons&drill=r1`]}>
      <QueryClientProvider client={client}>
        <EventHubEnvContext.Provider value={ENV}>{children}</EventHubEnvContext.Provider>
      </QueryClientProvider>
    </MemoryRouter>
  );

  beforeEach(() => {
    urls = [];
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      urls.push(new URL(url));
      return new Response(JSON.stringify(bundleBody), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }));
    configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('F1: the previous-period comparison sends views (never an empty list) and the schedule class', async () => {
    renderHook(() => useDowntimeBundle(pageBundleQuery(FILTERS, 'trends', 'calendar'), 'Asia/Tehran'), { wrapper });
    await waitFor(() => expect(urls).toHaveLength(1));
    const [url] = urls;
    expect(url.pathname).toMatch(/\/v2\/reports\/downtime-bundle$/);
    expect(url.searchParams.getAll('views')).toEqual(['day:duration:planned']);
    expect(url.searchParams.get('scheduleClass')).toBe('planned');
    expect(url.searchParams.has('tenantId')).toBe(false);
  });

  it('F2: a figure not split by class shows "—" and "Not available"; the reason once under its row (page 13 ruling 14)', async () => {
    const { result } = renderHook(() => useDowntimeBundle(pageBundleQuery(FILTERS, 'overview', null), 'Asia/Tehran'), { wrapper });
    await waitFor(() => expect(result.current.data).toBeDefined());
    render(<KpiSummary bundle={result.current} filters={FILTERS} />, { wrapper });
    expect(screen.queryByTestId('kpi-class-note')).toBeNull();
    const tile = screen.getByTestId('kpi-scheduled_availability');
    expect(tile).toHaveTextContent('—');
    expect(tile).toHaveTextContent('Not available');
    expect(tile).not.toHaveTextContent(/not split by schedule class/i);
    expect(screen.queryByRole('button', { name: 'About Scheduled availability' })).toBeNull();
    expect(within(screen.getByTestId('figures-headline')).getAllByText('Not available: not split by schedule class.')).toHaveLength(1);
    expect(reasonText('not_by_schedule_class')).toBe('Not split by schedule class');
  });

  it('L15: a filter change closes the listed Pareto bar but keeps the analysis mode', () => {
    const { result } = renderHook(() => ({ state: useDowntimeFilters(), location: useLocation() }), { wrapper });
    expect(new URLSearchParams(result.current.location.search).get('drill')).toBe('r1');
    act(() => result.current.state.change({ scheduleClass: 'unplanned' }));
    const params = new URLSearchParams(result.current.location.search);
    expect(params.get('drill')).toBeNull();
    expect(params.get('analysis')).toBe('reasons');
    expect(params.get('class')).toBe('unplanned');
  });

  it('filter race: two filter changes made before the router shows the first (a transition) both stay, with the controllable view', () => {
    const { result } = renderHook(() => ({ state: useDowntimeFilters(), controllable: useControllableView(), location: useLocation() }), { wrapper });
    act(() => {
      result.current.state.change({ unitIds: ['u2'] });
      result.current.state.change({ scheduleClass: 'unplanned' });
      result.current.controllable[1](true);
    });
    const params = new URLSearchParams(result.current.location.search);
    expect(params.get('units')).toBe('u2');
    expect(params.get('class')).toBe('unplanned');
    expect(params.get('controllable')).toBe('1');
    expect(params.get('analysis')).toBe('reasons');
  });

  it('filter race review: a reason drilled and a unit picked in one transition leave no reason drill (the unit resets it)', () => {
    const { result } = renderHook(() => ({ state: useDowntimeFilters(), location: useLocation() }), { wrapper });
    act(() => {
      result.current.state.change({ reasonPath: ['r1'] });
      result.current.state.change({ unitIds: ['u2'] });
    });
    const params = new URLSearchParams(result.current.location.search);
    expect(params.get('reasons')).toBeNull();
    expect(params.get('units')).toBe('u2');
  });
});
