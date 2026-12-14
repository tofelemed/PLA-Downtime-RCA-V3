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

/** The page has its views and cards: Causes & Pareto drops its skeleton once the plant's accounting mode is read. */
const settled = () => waitFor(() => expect(screen.queryByTestId('causes-mode-loading')).toBeNull());

/** The filter controls of the group, in order (inputs, selects, comboboxes, checkboxes). */
const controlsOf = (group: HTMLElement) => Array.from(group.querySelectorAll('input, select, button[role="combobox"], button[role="checkbox"]'));

/** Owner 13 Dec 2026 (the PLA pattern): no tab row, no export, no foot strip; filters top right or one row under the title. */
describe('the downtime filters on every page', () => {
  it.each(DOWNTIME_PAGES.map((page) => page.path))('%s: units first, no tab row, export or foot strip', async (path) => {
    open(`${path}?${WINDOW}`);
    const group = await screen.findByRole('group', { name: 'Downtime scope' });
    expect(controlsOf(group)[0]).toBe(within(group).getByRole('combobox', { name: 'Units' }));
    await settled();
    expect(screen.queryByRole('navigation', { name: 'Downtime analysis pages' })).toBeNull();
    expect(screen.queryByTestId('downtime-export')).toBeNull();
    expect(screen.queryByTestId('downtime-foot-strip')).toBeNull();
    expect(screen.queryByRole('link', { name: /^Next: / })).toBeNull();
  });

  it('/downtime (no views, many filters): the filters sit in one left-aligned row under the title', async () => {
    open(`/downtime?${WINDOW}`);
    const group = await screen.findByRole('group', { name: 'Downtime scope' });
    expect(group.closest('header')).toBeNull();
    expect(group).toHaveClass('justify-start');
    expect(screen.queryByTestId('view-row')).toBeNull();
    expect(within(group).queryByTestId('view-fields')).toBeNull();
  });

  it('/downtime/reliability (no views, two filters): the filters top right in the page header, no row under the title (owner 14 Dec 2026)', async () => {
    open(`/downtime/reliability?${WINDOW}`);
    const group = await screen.findByRole('group', { name: 'Downtime scope' });
    expect(group.closest('header')).not.toBeNull();
    expect(group).toHaveAttribute('data-place', 'top-right');
    expect(group).not.toHaveClass('w-full');
    expect(screen.queryByTestId('view-row')).toBeNull();
  });

  it.each(['/downtime/stops', '/downtime/causes', '/downtime/trends'])('%s (views): views top right, one left-aligned filter row under the title', async (path) => {
    open(`${path}?${WINDOW}`);
    await settled();
    const views = await screen.findByTestId('view-row');
    expect(views.closest('header')).not.toBeNull();
    const group = screen.getByRole('group', { name: 'Downtime scope' });
    expect(group.closest('header')).toBeNull();
    expect(group).toHaveClass('w-full', 'justify-start');
    expect(within(group).getByTestId('view-fields')).toBeInTheDocument();
    expect(within(group).getByTestId('view-action')).toBeInTheDocument();
  });

  it('no page keeps a mode select: on Trends Products follows Units; Trend by keeps its steps (page 16 ruling 3)', async () => {
    open(`/downtime/trends?${WINDOW}`);
    const group = await screen.findByRole('group', { name: 'Downtime scope' });
    expect(within(group).queryByText('Compare')).toBeNull();
    expect(controlsOf(group)[1]).toBe(within(group).getByRole('combobox', { name: 'Products' }));
    expect(within(group).getByLabelText('Trend by')).toHaveValue('day');
    expect([...(within(group).getByLabelText('Trend by') as HTMLSelectElement).options].map((option) => option.text)).toEqual(['By shift', 'By day', 'By week', 'By month']);
  });

  it('products apply when the list closes', async () => {
    open(`/downtime?${WINDOW}`);
    const group = await screen.findByRole('group', { name: 'Downtime scope' });
    fireEvent.click(within(group).getByRole('button', { name: 'Show all products' }));
    fireEvent.click(await within(group).findByRole('option', { name: 'Film grade · HD1' }));
    expect(new URLSearchParams(search).has('products')).toBe(false);
    fireEvent.keyDown(within(group).getByRole('combobox', { name: 'Products' }), { key: 'Escape' });
    await waitFor(() => expect(new URLSearchParams(search).getAll('products')).toEqual(['p1']));
  });

  it('Include micro-stops: one visible label, no hover title; ticking writes micro=1', async () => {
    open(`/downtime?${WINDOW}`);
    const box = await screen.findByRole('checkbox', { name: 'Include micro-stops' });
    expect(box.closest('[title]')).toBeNull();
    fireEvent.click(box);
    await waitFor(() => expect(new URLSearchParams(search).get('micro')).toBe('1'));
  });

  it('Stops: the schedule class ends the scope fields; the timeline drops it', async () => {
    const { unmount } = open(`/downtime/stops?${WINDOW}`);
    let group = await screen.findByRole('group', { name: 'Downtime scope' });
    await settled();
    expect(controlsOf(group).at(-1)).toBe(within(group).getByLabelText('Schedule class'));
    unmount();
    open(`/downtime/stops?${WINDOW}&presentation=timeline`);
    group = await screen.findByRole('group', { name: 'Downtime scope' });
    expect(within(group).queryByLabelText('Schedule class')).toBeNull();
  });

  it('Causes on Lost production: the scope fields end with Revision, then the view\'s own fields; no mode select (page 15 ruling 4)', async () => {
    open(`/downtime/causes?${WINDOW}`);
    const group = await screen.findByRole('group', { name: 'Downtime scope' });
    await settled();
    const fields = within(group).getByTestId('view-fields');
    expect(controlsOf(group).filter((control) => !fields.contains(control)).at(-1)).toBe(within(group).getByLabelText('Revision'));
    expect(within(group).queryByLabelText('Rank by')).toBeNull();
  });
});

/** Unprefixed width classes wider than a 390 px phone's content (390 − 2 × 16 px gutter). */
function tooWide(root: HTMLElement): string[] {
  const tokens = [...root.querySelectorAll('[class]')].flatMap((node) => (node.getAttribute('class') ?? '').split(/\s+/));
  return tokens.filter((token) => {
    const match = /^(?:min-)?w-(?:\[(\d+(?:\.\d+)?)rem\]|\[(\d+)px\]|(\d+))$/.exec(token);
    if (!match) return false;
    const px = match[1] ? Number(match[1]) * 16 : match[2] ? Number(match[2]) : Number(match[3]) * 4;
    return px > 358;
  });
}

describe('the downtime filters on a phone', () => {
  it.each(DOWNTIME_PAGES.map((page) => page.path))('%s: no wide element on the page', async (path) => {
    open(`${path}?${WINDOW}`);
    await screen.findByRole('group', { name: 'Downtime scope' });
    await settled();
    expect(tooWide(screen.getByTestId('downtime-analysis'))).toEqual([]);
  });
});
