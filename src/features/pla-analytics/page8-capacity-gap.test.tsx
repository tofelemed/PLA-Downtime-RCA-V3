import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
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
  useEventHubEnv: () => ({ tenantId: 'tenant-a', timezone: 'Asia/Tehran', timezoneIsFallback: false, units: [{ id: 'u1', name: 'HDPE Extruder 1' }], unitsLoading: false, allReasonCodes: [], reasonCodes: [], unitName: (id: string) => id, reasonName: (id: string) => id }),
}));
vi.mock('@/api/v2/queries/plant-clock', async () => (await import('@/test/plant-clock-view')).plantClockModuleMock());
const mode = vi.hoisted(() => ({ isDeclared: false, isLoading: false }));
vi.mock('@/features/accounting-mode/use-loss-accounting-mode', () => ({ useLossAccountingMode: () => ({ isDeclared: mode.isDeclared, anyDeclared: mode.isDeclared, isDay: mode.isDeclared, isLoading: mode.isLoading }) }));

const { PlaAnalyticsPage } = await import('./pla-analytics-page');
const AT = '2026-11-12T10:35:00.000Z';
const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
const kind = (value: string | null) => ({ value, uom: value && 't', timebase: value && 'h', rateVersionId: null, version: null, effectiveFrom: null, effectiveTo: null });
const ROW = {
  profileId: 'p1', profileVersion: 1, unitId: 'u1', unitName: 'HDPE Extruder 1', productId: 'pr1', productName: 'HDPE grade A', operatingMode: 'normal', quantityUom: 't',
  rates: { nameplate: kind(null), demonstrated: kind(null), sustained: kind('28'), planning: kind('28'), budget: kind(null), forecast: kind(null) },
  gaps: [
    { upper: 'nameplate', lower: 'demonstrated', gap: null, ratio: null, reason: 'not_set' },
    { upper: 'demonstrated', lower: 'sustained', gap: null, ratio: null, reason: 'not_set' },
    { upper: 'sustained', lower: 'planning', gap: '0', ratio: '0', reason: null },
  ],
  ratios: [
    { numerator: 'sustained', denominator: 'nameplate', ratio: null, reason: 'not_set' },
    { numerator: 'planning', denominator: 'sustained', ratio: '1', reason: null },
  ],
};

describe('Page 8 — Capacity gap (D12, rulings 1–22; owner 13 Dec 2026)', () => {
  let client: QueryClient;
  let fetchMock: ReturnType<typeof vi.fn>;
  const capacityReads = () => fetchMock.mock.calls.map(([input]) => new URL(String(input))).filter((url) => url.pathname.endsWith('/reports/capacity-gap'));
  const open = (path = '/pla-analytics/capacity-gap?units=u1') =>
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>{PLA_PAGES.map((page) => <Route key={page.path} path={page.path} element={<PlaAnalyticsPage />} />)}</Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );
  const exits = () => screen.queryAllByRole('link', { name: 'Reports & exports' });
  beforeEach(() => {
    actAs('SuperAdmin');
    Object.assign(mode, { isDeclared: false, isLoading: false });
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
    fetchMock = vi.fn(async (input: string) => {
      const url = new URL(input);
      if (url.pathname.endsWith('/reports/capacity-gap')) return json({ at: AT, items: [ROW], limit: 200, truncated: false, asOf: AT });
      return json({ items: [], nextCursor: null, asOf: AT, scope: { tenantId: 'tenant-a' } });
    });
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => {
    client.clear();
    vi.unstubAllGlobals();
  });

  it('filters top right in the page header (units, products, As of); no window, ledger, revision or exit (owner 13 Dec 2026)', async () => {
    const { container } = open();
    // the first test loads the lazy page cold
    await screen.findByTestId('capacity-kpi-sustained', undefined, { timeout: 10_000 });
    const filters = screen.getByTestId('analytics-filters');
    expect(filters.closest('header')).not.toBeNull();
    expect(within(filters).getByTestId('filter-units')).toBeInTheDocument();
    expect(within(filters).getByTestId('filter-products')).toBeInTheDocument();
    expect(within(filters).getByTestId('capacity-as-of-date')).toHaveTextContent('As of now');
    expect(screen.queryByTestId('pla-scope-toggles')).toBeNull();
    expect(screen.queryByTestId('pla-approved')).toBeNull();
    expect(screen.queryByTestId('capacity-gap-filters')).toBeNull();
    expect(container.querySelector('#pla-window')).toBeNull();
    expect(exits()).toHaveLength(0);
    expect(screen.queryByTestId('capacity-foot-strip')).toBeNull();
  });

  it('a picked As of date reads "As of <date>" and × goes back to now', async () => {
    open('/pla-analytics/capacity-gap?units=u1&asOf=2026-11-10');
    const field = await screen.findByTestId('capacity-as-of');
    expect(field).toHaveTextContent(/^As of\s*2026-11-10$/);
    fireEvent.click(within(field).getByRole('button', { name: 'As of now' }));
    expect(await screen.findByTestId('capacity-as-of-date')).toHaveTextContent('As of now');
  });

  it('operator: same figures, no links to the profile', async () => {
    actAs('operator');
    open();
    expect(await screen.findByTestId('capacity-sustained')).toHaveTextContent('28 t/h');
    expect(screen.getByTestId('capacity-kpi-sustained').tagName).not.toBe('A');
    expect(exits()).toHaveLength(0);
    expect(screen.getAllByText('HDPE grade A').every((node) => node.closest('a') === null)).toBe(true);
  });

  it('declared plant: the note alone, no band, no foot strip, no exit, no capacity request (owner 13 Dec 2026: no page tabs, no report links)', async () => {
    mode.isDeclared = true;
    open();
    const note = await screen.findByTestId('declared-unavailable');
    expect(note).toHaveTextContent('Not available: this unit declares its losses, so capacity figures are not computed');
    expect(screen.queryByTestId('analytics-filters')).toBeNull();
    expect(screen.queryByTestId('capacity-as-of')).toBeNull();
    expect(screen.queryByTestId('pla-foot-strip')).toBeNull();
    expect(screen.queryByRole('group', { name: /scope/ })).toBeNull();
    expect(exits()).toHaveLength(0);
    expect(screen.queryByRole('navigation', { name: 'Production loss analysis pages' })).toBeNull();
    expect(capacityReads()).toHaveLength(0);
  });

  it('declared plant on OEE: the OEE page with its filters, no declared note (owner 2026-12-08)', async () => {
    mode.isDeclared = true;
    open('/pla-analytics/oee?units=u1');
    expect(await screen.findByTestId('analytics-filters')).toBeInTheDocument();
    expect(screen.getByTestId('pla-analytics-v2')).toHaveAttribute('data-view', 'oee');
    expect(screen.queryByTestId('declared-unavailable')).toBeNull();
  });

  it('waits for the accounting mode', async () => {
    mode.isLoading = true;
    open();
    expect(await screen.findByTestId('pla-mode-loading')).toBeInTheDocument();
    expect(screen.queryByTestId('pla-capacity-gap')).toBeNull();
    expect(screen.queryByTestId('analytics-filters')).toBeNull();
    expect(capacityReads()).toHaveLength(0);
  });
});
