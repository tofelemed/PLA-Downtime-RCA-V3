import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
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
vi.mock('@/features/pla-analytics/hooks/use-production-day-start', () => ({ useProductionDayStart: () => ({ dayStart: '06:00', loading: false }) }));
const mode = vi.hoisted(() => ({ isDeclared: false, isLoading: false }));
vi.mock('@/features/accounting-mode/use-loss-accounting-mode', () => ({ useLossAccountingMode: () => ({ isDeclared: mode.isDeclared, isDay: mode.isDeclared, isLoading: mode.isLoading }) }));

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

describe('Page 8 — Capacity gap (D12, rulings 1–22)', () => {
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

  it("one exit, at the band's end", async () => {
    const { container } = open();
    const band = await screen.findByRole('group', { name: 'Capacity gap scope' });
    await screen.findByTestId('capacity-sustained');
    expect(exits()).toHaveLength(1);
    expect(within(band).getByRole('link', { name: 'Reports & exports' })).toBeInTheDocument();
    expect(screen.queryByTestId('analytics-filters')).toBeNull();
    expect(container.querySelector('#pla-window')).toBeNull();
    expect(screen.queryByTestId('pla-foot-strip')).toBeNull();
    // the instant read is the card header's line now; the last tab has no foot strip (UI review 8.4)
    expect(screen.queryByTestId('capacity-foot-strip')).toBeNull();
    expect(await screen.findByTestId('card-basis')).toHaveTextContent('Approved rates in force at 12 Nov 2026 14:05');
  });

  it('operator: same table, no exit', async () => {
    actAs('operator');
    open();
    expect(await screen.findByTestId('capacity-sustained')).toHaveTextContent('28.00 t/h');
    expect(screen.getByRole('group', { name: 'Capacity gap scope' })).toBeInTheDocument();
    expect(exits()).toHaveLength(0);
    expect(screen.getByText('HDPE grade A').closest('a')).toBeNull();
  });

  it('declared plant: the note with the exit at its end, the tab selected, no band, no foot strip (last tab), no capacity request', async () => {
    mode.isDeclared = true;
    open();
    const note = await screen.findByTestId('declared-unavailable');
    expect(note).toHaveTextContent('Not available: this plant declares its losses, so capacity figures are not computed');
    expect(screen.queryByTestId('capacity-gap-filters')).toBeNull();
    expect(screen.queryByTestId('capacity-foot-strip')).toBeNull();
    expect(screen.queryByTestId('pla-foot-strip')).toBeNull();
    expect(screen.queryByRole('group', { name: /scope/ })).toBeNull();
    expect(exits()).toHaveLength(1);
    // UI review 8.5 (X11): one row, the exit at the note's far end
    expect(note).toContainElement(exits()[0]);
    const tabs = screen.getByRole('navigation', { name: 'Production loss analysis pages' });
    expect(within(tabs).getByRole('link', { name: 'Capacity gap' })).toHaveAttribute('aria-current', 'page');
    expect(within(tabs).queryByRole('link', { name: 'OEE' })).toBeNull();
    expect(capacityReads()).toHaveLength(0);
  });

  it('declared plant on OEE: its tab selected and "Next: Reconciliation & data quality →" (owner D16, UI review 5.2)', async () => {
    mode.isDeclared = true;
    open('/pla-analytics/oee?units=u1');
    const note = await screen.findByTestId('declared-unavailable');
    expect(note).toContainElement(exits()[0]);
    const tabs = screen.getByRole('navigation', { name: 'Production loss analysis pages' });
    expect(within(tabs).getByRole('link', { name: 'OEE' })).toHaveAttribute('aria-current', 'page');
    expect(within(tabs).queryByRole('link', { name: 'Capacity gap' })).toBeNull();
    const foot = screen.getByTestId('pla-foot-strip');
    expect(within(foot).getByRole('link', { name: 'Next: Reconciliation & data quality →' }).getAttribute('href')).toMatch(/^\/pla-analytics\/reconciliation\?.*units=u1/);
    // no band and no figures, so no window to state: only the way on (batch B1 check)
    expect(foot).toHaveTextContent(/^Next: Reconciliation & data quality →$/);
  });

  it('waits for the accounting mode', async () => {
    mode.isLoading = true;
    open();
    expect(await screen.findByTestId('pla-mode-loading')).toBeInTheDocument();
    expect(screen.queryByTestId('pla-capacity-gap')).toBeNull();
    expect(screen.queryByTestId('capacity-gap-filters')).toBeNull();
    expect(capacityReads()).toHaveLength(0);
  });
});
