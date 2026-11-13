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

/** `matchMedia` answering `(min-width: Npx)` for a window `width` px wide. */
function viewport(width: number) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: width >= Number(/min-width:\s*(\d+)px/.exec(query)?.[1] ?? 0),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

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

/** Screenshot check F1 (PLA pages 1–8 pattern, UI review X2): on a phone the band is one summary button with every control in its sheet. */
describe('the downtime band on a phone', () => {
  it.each(DOWNTIME_PAGES.map((page) => page.path))('%s: one summary button; no band control or wide element on the page', async (path) => {
    viewport(390);
    open(`${path}?${WINDOW}`);
    const band = await screen.findByRole('group', { name: 'Downtime scope' });
    await screen.findByTestId('downtime-foot-strip');
    expect(within(band).getAllByRole('button')).toEqual([within(band).getByTestId('band-summary')]);
    expect(within(band).queryByRole('combobox')).toBeNull();
    expect(screen.queryByLabelText('From')).toBeNull();
    expect(screen.queryByTestId('downtime-export')).toBeNull();
    expect(tooWide(screen.getByTestId('downtime-analysis'))).toEqual([]);
  });

  it('the button reads the scope; its sheet holds line 1, line 2 and the export, in that order', async () => {
    viewport(390);
    open(`/downtime?${WINDOW}&class=planned`);
    const band = await screen.findByRole('group', { name: 'Downtime scope' });
    // the production day (06:00) comes with the plant's site, so the range settles once the site is read
    fireEvent.click(await within(band).findByRole('button', { name: 'Downtime scope: HDPE Extruder 1 · 13 Oct – 11 Nov 2026 · Include drafts · Planned' }));
    const sheet = await screen.findByRole('dialog', { name: 'Downtime scope' });
    await waitFor(() => expect(within(sheet).getByLabelText('From')).toBeInTheDocument());
    const order = [
      within(sheet).getByRole('combobox', { name: 'Units' }), within(sheet).getByLabelText('Window'), within(sheet).getByLabelText('From'), within(sheet).getByLabelText('To'),
      within(sheet).getByLabelText('Revision'), within(sheet).getByRole('combobox', { name: 'Products' }), within(sheet).getByLabelText('Schedule class'),
      within(sheet).getByRole('checkbox', { name: 'Include micro-stops' }), within(sheet).getByTestId('downtime-export'),
    ];
    expect(order.slice(1).every((node, i) => order[i].compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
  });

  it('a rolling window reads by its name; narrowing filters are named, defaults are not', async () => {
    viewport(390);
    open('/downtime/trends?window=30d&products=p1&micro=1');
    const band = await screen.findByRole('group', { name: 'Downtime scope' });
    await waitFor(() => expect(within(band).getByRole('button', { name: 'Downtime scope: All units · Last 30 days · Include drafts · HD1 Film grade · Include micro-stops' })).toBeInTheDocument());
  });
});

/** Screenshot check F2: line 2's fields have fixed widths (as page 10's band), so the line keeps one row at 1440. */
describe('the filters line keeps one row', () => {
  it('fixed widths on the search fields and selects of line 2', async () => {
    open(`/downtime/trends?${WINDOW}`);
    const band = await screen.findByRole('group', { name: 'Downtime scope' });
    const line2 = within(band).getByRole('group', { name: 'Filters' });
    for (const name of ['Products', 'Shifts', 'Crews']) expect(within(line2).getByRole('combobox', { name }).parentElement).toHaveClass('sm:w-40');
    expect(within(line2).getByLabelText('Schedule class')).toHaveClass('sm:w-36');
    expect(within(line2).getByLabelText('Trend by')).toHaveClass('sm:w-32');
  });
});

/** Page 14 screenshot check F2: a line 2 that would hold one control is not drawn; the control ends line 1 (as page 10's band). */
describe('one control joins line 1', () => {
  const lines = (band: HTMLElement) => ({ one: band.querySelector('[data-band-line="1"]') as HTMLElement, two: band.querySelector('[data-band-line="2"]') });

  it.each([
    ['/downtime/stops', 'Schedule class'],
  ])('%s: one band row, the single control at its end', async (path, label) => {
    open(`${path}?${WINDOW}`);
    const band = await screen.findByRole('group', { name: 'Downtime scope' });
    await screen.findByTestId('downtime-foot-strip');
    const { one, two } = lines(band);
    expect(two).toBeNull();
    expect(within(band).queryByRole('group', { name: 'Filters' })).toBeNull();
    const control = within(one).getByLabelText(label);
    const controls = Array.from(one.querySelectorAll('input, select, button[role="combobox"]'));
    expect(controls[controls.length - 1]).toBe(control);
  });

  it('/downtime/causes on Lost production: one band row ending with Revision, no mode select (page 15 ruling 4)', async () => {
    open(`/downtime/causes?${WINDOW}`);
    const band = await screen.findByRole('group', { name: 'Downtime scope' });
    await screen.findByTestId('downtime-foot-strip');
    const { one, two } = lines(band);
    expect(two).toBeNull();
    const controls = Array.from(one.querySelectorAll('input, select, button[role="combobox"]'));
    expect(controls[controls.length - 1]).toBe(within(one).getByLabelText('Revision'));
    expect(within(band).queryByLabelText('Rank by')).toBeNull();
  });

  it.each(['/downtime', '/downtime/trends'])('%s: two rows, line 2 the filters', async (path) => {
    open(`${path}?${WINDOW}`);
    const band = await screen.findByRole('group', { name: 'Downtime scope' });
    const { two } = lines(band);
    expect(two).not.toBeNull();
    expect(within(band).getByRole('group', { name: 'Filters' })).toContainElement(within(band).getByLabelText('Schedule class'));
  });

  it('the timeline and Reliability have no line 2 and nothing added to line 1', async () => {
    open(`/downtime/stops?${WINDOW}&presentation=timeline`);
    const band = await screen.findByRole('group', { name: 'Downtime scope' });
    expect(lines(band).two).toBeNull();
    expect(within(band).queryByLabelText('Schedule class')).toBeNull();
  });
});
