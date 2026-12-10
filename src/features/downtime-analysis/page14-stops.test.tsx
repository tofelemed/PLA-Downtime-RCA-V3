import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import { DOWNTIME_PAGES } from '@/features/analysis-navigation/analysis-pages';
import { actAs } from '@/test/acting-user';
import { FROM, listBody, REASONS, TO, WINDOW, type StopsWorld } from './page14-test-fixtures';

const accounting = { declared: false };

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));
vi.mock('@/features/event-hub/event-hub-frame', () => ({ EventHubFrame: ({ children }: { children: ReactNode }) => children }));
vi.mock('@/features/accounting-mode/use-loss-accounting-mode', () => ({ useLossAccountingMode: () => ({ isDeclared: accounting.declared, anyDeclared: accounting.declared, isDay: false, isLoading: false }) }));
vi.mock('@/features/event-hub/use-event-hub-env', () => ({
  useEventHubEnv: () => ({
    tenantId: 'tenant-a', timezone: 'Asia/Tehran', timezoneIsFallback: false, unitsLoading: false, allReasonCodes: [], reasonCodes: [],
    units: [{ id: 'u1', code: 'Extruder1', name: 'HDPE Extruder 1', siteId: null }, { id: 'u2', code: 'Line2', name: 'EXT-Line2', siteId: null }],
    unitName: (id: string) => (id === 'u2' ? 'EXT-Line2' : 'HDPE Extruder 1'),
    reasonName: (id: string | null) => (id ? REASONS[id] ?? 'Unknown' : '—'),
  }),
}));

const { DowntimeAnalysisPage } = await import('./downtime-page');

const world: StopsWorld = { ongoing: false, empty: false };
const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
let client: QueryClient;
let calls: URL[];

const openStops = (search = '') =>
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/downtime/stops?${WINDOW}${search}`]}>
        <Routes>
          {DOWNTIME_PAGES.map((page) => <Route key={page.path} path={page.path} element={<DowntimeAnalysisPage />} />)}
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

beforeEach(() => {
  Object.assign(world, { ongoing: false, empty: false });
  accounting.declared = false;
  calls = [];
  actAs('SuperAdmin');
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(TO) });
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
  vi.stubGlobal('fetch', vi.fn(async (input: string) => {
    const url = new URL(input);
    calls.push(url);
    return json(listBody(url, world));
  }));
});
afterEach(() => {
  client.clear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const card = () => screen.getByTestId('event-list-card');
const rowOf = async (name: string) => (await screen.findByRole('link', { name })).closest('tr') as HTMLElement;
const stopRequest = () => calls.find((url) => url.pathname.endsWith('/production-events') && url.searchParams.get('physicalTypes') !== null);
const order = (nodes: Element[]) => nodes.slice(1).every((node, i) => nodes[i].compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING);

describe('page 14: views and band', () => {
  it('views row instead of Show', async () => {
    openStops('&units=u1');
    const views = await screen.findByRole('navigation', { name: 'Stops & timeline views' });
    expect(within(views).getByRole('link', { name: 'Stop records' })).toHaveAttribute('aria-current', 'page');
    const timeline = new URL(within(views).getByRole('link', { name: 'Stop timeline' }).getAttribute('href') ?? '', 'http://app');
    expect(timeline.searchParams.get('presentation')).toBe('timeline');
    expect(timeline.searchParams.get('units')).toBe('u1');
    expect(timeline.searchParams.get('from')).toBe(FROM);
    expect(screen.queryByLabelText('Show')).toBeNull();
    expect(screen.queryByText('Show')).toBeNull();
  });

  it('band for this page: page 13 band, line 1 the scope, line 2 the schedule class', async () => {
    const { unmount } = openStops();
    const band = await screen.findByRole('group', { name: 'Downtime scope' });
    await waitFor(() => expect(within(band).getByLabelText('From')).toBeInTheDocument());
    const controls = [within(band).getByRole('combobox', { name: 'Units' }), within(band).getByLabelText('Window'), within(band).getByLabelText('From'), within(band).getByLabelText('To'), within(band).getByLabelText('Schedule class')];
    expect(order(controls)).toBe(true);
    for (const absent of ['Revision', 'Include micro-stops', 'Products']) expect(within(band).queryByLabelText(absent)).toBeNull();
    expect(screen.queryByTestId('downtime-export')).toBeNull();
    unmount();
    openStops('&presentation=timeline');
    await screen.findByRole('group', { name: 'Downtime scope' });
    expect(screen.queryByLabelText('Schedule class')).toBeNull();
  });

  it('foot strip: the window once, then the next view, then the next tab', async () => {
    const { unmount } = openStops('&units=u1');
    const strip = await screen.findByTestId('downtime-foot-strip');
    await waitFor(() => expect(strip).toHaveTextContent('11 Oct – 10 Nov 2026'));
    const next = new URL(within(strip).getByRole('link', { name: 'Next: Stop timeline →' }).getAttribute('href') ?? '', 'http://app');
    expect(next.searchParams.get('presentation')).toBe('timeline');
    unmount();
    openStops('&units=u1&presentation=timeline');
    const after = await screen.findByTestId('downtime-foot-strip');
    const causes = new URL(within(after).getByRole('link', { name: 'Next: Causes & Pareto →' }).getAttribute('href') ?? '', 'http://app');
    expect(causes.pathname).toBe('/downtime/causes');
    expect(causes.searchParams.get('units')).toBe('u1');
    expect(causes.searchParams.get('to')).toBe(TO);
  });
});

describe('page 14: the stop records card', () => {
  it('card heading for screen readers, one help button', async () => {
    openStops();
    await screen.findByRole('link', { name: /^Open stop on HDPE Extruder 1, starting 29 Oct 09:30$/ }, { timeout: 10000 });
    expect(within(card()).getByRole('heading', { level: 2, name: 'Stop records' })).toHaveClass('sr-only');
    expect(within(card()).getByRole('button', { name: 'About this card: Stop records' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'About States' })).toBeNull();
    expect(within(card()).getAllByRole('button', { name: /^About / })).toHaveLength(1);
  });

  it('stop-list columns, also on a declared plant', async () => {
    accounting.declared = true;
    openStops();
    await screen.findByRole('link', { name: /29 Oct 09:30$/ });
    const headers = within(card()).getAllByRole('columnheader').map((th) => th.getAttribute('aria-label') ?? th.textContent);
    expect(headers).toEqual(['Start', 'Duration', 'Unit · asset', 'Schedule class', 'Reason', 'States', 'Source']);
    expect(within(card()).queryAllByRole('cell').some((cell) => cell.textContent === 'Downtime')).toBe(false);
  });

  it('short start dates and stop link names', async () => {
    openStops();
    const first = await rowOf('Open stop on HDPE Extruder 1, starting 29 Oct 09:30');
    expect(within(first).getByTestId('event-row')).toHaveTextContent(/^29 Oct 09:30$/);
    expect(card()).not.toHaveTextContent(/2026-10-29/);
  });

  it('coding in the Reason cell, Code for writers only', async () => {
    actAs('operator');
    const { unmount } = openStops();
    const row = await rowOf('Open stop on HDPE Extruder 1, starting 28 Oct 19:18');
    const reason = within(row).getByTestId('event-reason');
    expect(reason).toHaveTextContent(/^Not coded$/);
    expect(reason).toHaveAttribute('data-tone', 'warning');
    expect(reason.querySelector('svg')).not.toBeNull();
    expect(row.querySelector('[data-state-dimension]')).toBeNull();
    expect(row).not.toHaveTextContent(/Uncoded|Ended|Ongoing/);
    fireEvent.click(within(row).getByRole('button', { name: 'Code stop on HDPE Extruder 1, starting 28 Oct 19:18' }));
    expect(await screen.findByRole('dialog', { name: 'Code stop' })).toBeInTheDocument();
    unmount();
    client.clear();
    actAs('production_accountant');
    openStops();
    const readOnly = await rowOf('Open stop on HDPE Extruder 1, starting 28 Oct 19:18');
    expect(within(readOnly).queryByRole('button', { name: /^Code / })).toBeNull();
  });

  it('ongoing row: the live glyph and the elapsed time, no Ongoing chip', async () => {
    world.ongoing = true;
    openStops();
    const row = await rowOf('Open stop on EXT-Line2, starting 10 Nov 11:33');
    const duration = within(row).getByTestId('event-duration');
    expect(duration).toHaveTextContent(/^Ongoing 1 h 20 min$/);
    expect(duration.querySelector('.text-info')).not.toBeNull();
    expect(duration.querySelector('svg')).not.toBeNull();
    expect(row.querySelector('[data-state-value="open"]')).toBeNull();
  });

  it('one class chosen: no Schedule class column; the request is unchanged', async () => {
    openStops('&class=unplanned');
    await screen.findByRole('link', { name: /29 Oct 09:30$/ });
    expect(within(card()).queryByRole('columnheader', { name: 'Schedule class' })).toBeNull();
    expect(stopRequest()?.searchParams.get('scheduleClasses')).toBe('unplanned');
  });

  it('one unit chosen: the Asset column', async () => {
    openStops('&units=u1');
    const first = await rowOf('Open stop on HDPE Extruder 1, starting 29 Oct 09:30');
    expect(within(card()).getByRole('columnheader', { name: 'Asset' })).toBeInTheDocument();
    expect(within(card()).queryByRole('columnheader', { name: 'Unit · asset' })).toBeNull();
    await waitFor(() => expect(within(first).getByTestId('event-asset')).toHaveTextContent(/^Main drive and gearbox$/));
    const piRow = await rowOf('Open stop on HDPE Extruder 1, starting 28 Oct 19:32');
    expect(within(piRow).getByTestId('event-asset')).toHaveTextContent(/^—$/);
  });

  it('stop words when empty', async () => {
    world.empty = true;
    openStops();
    expect(await screen.findByText('No stops recorded')).toBeInTheDocument();
    expect(screen.getByText('No stop of these units overlaps this window.')).toBeInTheDocument();
    expect(screen.queryByText('No events')).toBeNull();
  });

  it('badges carry a glyph; View accounting leaves the page with the exit glyph', async () => {
    openStops();
    const row = await rowOf('Open stop on HDPE Extruder 1, starting 28 Oct 19:32');
    expect(within(row).getByTestId('event-accounting-state').querySelector('svg')).not.toBeNull();
    expect(within(row).getByTestId('event-incident').querySelector('svg')).not.toBeNull();
    const link = within(row).getByRole('link', { name: 'View accounting' });
    expect(link.querySelector('[data-exit-glyph]')).not.toBeNull();
  });
});

describe('page 14: phones', () => {
  it('below 640 px each stop is stacked lines, every fact kept, Code included', async () => {
    actAs('operator');
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: !query.includes('min-width'), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
    openStops();
    const row = await rowOf('Open stop on HDPE Extruder 1, starting 28 Oct 19:18');
    expect(within(card()).getAllByRole('columnheader').map((th) => th.textContent)).toEqual(['Stop']);
    const stacked = within(row).getByTestId('stop-stacked');
    expect(stacked).toHaveTextContent('28 Oct 19:18');
    expect(stacked).toHaveTextContent('4 min');
    expect(stacked).toHaveTextContent('HDPE Extruder 1');
    expect(stacked).toHaveTextContent('Not classified');
    expect(stacked).toHaveTextContent('PI');
    expect(within(stacked).getByTestId('event-reason')).toHaveTextContent('Not coded');
    expect(within(stacked).getByRole('button', { name: 'Code stop on HDPE Extruder 1, starting 28 Oct 19:18' })).toBeInTheDocument();
    expect(within(stacked).getByTestId('event-accounting-state')).toHaveTextContent('Accounting: approved');
    expect(within(stacked).getByRole('link', { name: 'View accounting' })).toBeInTheDocument();
  });
});

describe('page 14: carried filters', () => {
  it('said once, only when carried', async () => {
    const { unmount } = openStops('&products=p1&shifts=Day');
    await screen.findByRole('link', { name: /29 Oct 09:30$/ });
    const notes = screen.getAllByTestId('carried-filters-note');
    expect(notes).toHaveLength(1);
    expect(notes[0]).toHaveTextContent(/^Not applied to this list: the product and shift choices carried from another page\. It lists every stop of the units, window and schedule class\.$/);
    expect(stopRequest()?.searchParams.has('productIds')).toBe(false);
    unmount();
    client.clear();
    const plain = openStops();
    await screen.findByRole('link', { name: /29 Oct 09:30$/ });
    expect(screen.queryByTestId('carried-filters-note')).toBeNull();
    plain.unmount();
    openStops('&presentation=timeline&class=planned');
    expect(await screen.findByTestId('carried-filters-note')).toHaveTextContent(/^Not applied to the timeline: the schedule class carried from another page\. It draws every stop of the units and window, in every class\.$/);
  });
});
