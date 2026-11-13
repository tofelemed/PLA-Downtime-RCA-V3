import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import { DOWNTIME_PAGES } from '@/features/analysis-navigation/analysis-pages';
import { bundleBody, FROM, listBody, TO, WINDOW } from './page13-test-fixtures';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));
vi.mock('@/features/event-hub/event-hub-frame', () => ({ EventHubFrame: ({ children }: { children: ReactNode }) => children }));
vi.mock('@/features/event-hub/use-event-hub-env', () => ({
  useEventHubEnv: () => ({
    tenantId: 'tenant-a', timezone: 'Asia/Tehran', timezoneIsFallback: false, unitsLoading: false, allReasonCodes: [], reasonCodes: [],
    units: [{ id: 'u1', code: 'X1', name: 'HDPE Extruder 1', siteId: null }], unitName: () => 'HDPE Extruder 1', reasonName: (id: string) => id,
  }),
}));

const { DowntimeAnalysisPage } = await import('./downtime-page');

const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
const REPORT = { calculationRunIds: [], groups: [], total: '0', totals: [], summary: [], units: [], views: [], groupBy: 'reason', metric: 'duration', unit: 's', scheduleClass: null };
const envelope = (data: unknown) => ({
  data, asOf: TO, calculationRunId: null, policyVersion: null, scope: { tenantId: 'tenant-a' }, coverage: { from: FROM, to: TO, ratio: 1 },
  dataQuality: { missingCount: 0, provisionalCount: 0 }, isProvisional: true,
});

let client: QueryClient;
let search = '';
function Probe() {
  search = useLocation().search;
  return null;
}
const open = (path: string) =>
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Probe />
        <Routes>
          {DOWNTIME_PAGES.map((page) => <Route key={page.path} path={page.path} element={<DowntimeAnalysisPage />} />)}
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
  vi.stubGlobal('fetch', vi.fn(async (input: string) => {
    const url = new URL(input);
    if (url.pathname.endsWith('/reports/downtime-bundle')) return json(bundleBody(url, { provisional: true, empty: false }));
    if (url.pathname.includes('/reports/')) return json(envelope(REPORT));
    return json(listBody(url));
  }));
});
afterEach(() => {
  client.clear();
  vi.unstubAllGlobals();
});

/** Page 13 rulings 2–7 and the controller's band ruling: the five Downtime pages share the band and the foot strip. */
describe('the downtime band on every page', () => {
  it.each(DOWNTIME_PAGES.map((page) => [page.path, page.key] as const))('%s: the band and the foot strip', async (path, key) => {
    open(`${path}?${WINDOW}`);
    const band = await screen.findByRole('group', { name: 'Downtime scope' });
    const first = band.querySelector('input, select, button');
    expect(first).toBe(within(band).getByRole('combobox', { name: 'Units' }));
    const strip = await screen.findByTestId('downtime-foot-strip');
    if (key === 'reliability') expect(within(strip).queryByRole('link')).toBeNull();
    else expect(within(strip).getByRole('link', { name: /^Next: / })).toBeInTheDocument();
  });

  it('mode selects keep their labels until their phase, first on the filters line', async () => {
    open(`/downtime/trends?${WINDOW}`);
    const band = await screen.findByRole('group', { name: 'Downtime scope' });
    const line2 = within(band).getByRole('group', { name: 'Filters' });
    const label = within(line2).getByText('Compare');
    expect(label).not.toHaveClass('sr-only');
    expect(line2.querySelector('select, input, button')).toBe(within(line2).getByLabelText('Compare'));
    expect(within(line2).getByLabelText('Trend by')).toHaveValue('day');
    expect([...(within(line2).getByLabelText('Trend by') as HTMLSelectElement).options].map((option) => option.text)).toEqual(['By shift', 'By day', 'By week', 'By month']);
  });

  it.each([
    ['/downtime', true],
    ['/downtime/trends', true],
    ['/downtime/causes?analysis=assets', true],
    ['/downtime/stops', false],
    ['/downtime/reliability', false],
    ['/downtime/causes', false],
  ])('export only on bundle pages, at the band end: %s', async (path, shown) => {
    open(`${path}${path.includes('?') ? '&' : '?'}${WINDOW}`);
    const band = await screen.findByRole('group', { name: 'Downtime scope' });
    await screen.findByTestId('downtime-foot-strip');
    const exporter = within(band).queryByTestId('downtime-export');
    if (!shown) {
      expect(exporter).toBeNull();
      return;
    }
    expect(exporter).not.toBeNull();
    const line1 = band.querySelector('[data-band-line="1"]') as HTMLElement;
    expect(line1.lastElementChild).toContainElement(exporter);
  });

  it('products apply when the list closes', async () => {
    open(`/downtime?${WINDOW}`);
    const band = await screen.findByRole('group', { name: 'Downtime scope' });
    fireEvent.click(within(band).getByRole('button', { name: 'Show all products' }));
    fireEvent.click(await within(band).findByRole('option', { name: 'HD1 Film grade' }));
    expect(new URLSearchParams(search).has('products')).toBe(false);
    fireEvent.keyDown(within(band).getByRole('combobox', { name: 'Products' }), { key: 'Escape' });
    await waitFor(() => expect(new URLSearchParams(search).getAll('products')).toEqual(['p1']));
  });

  it('Include micro-stops: one visible label, no hover title; ticking writes micro=1', async () => {
    open(`/downtime?${WINDOW}`);
    const box = await screen.findByRole('checkbox', { name: 'Include micro-stops' });
    expect(box.closest('[title]')).toBeNull();
    fireEvent.click(box);
    await waitFor(() => expect(new URLSearchParams(search).get('micro')).toBe('1'));
  });
});
