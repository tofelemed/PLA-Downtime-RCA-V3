import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import { DOWNTIME_PAGES } from '@/features/analysis-navigation/analysis-pages';
import { actAs } from '@/test/acting-user';
import { DEFAULT_WORLD, NOW, PREVIOUS_FROM, responseOf, SEARCH, THIS_FROM, type TrendsWorld } from './page16-test-fixtures';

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

const world: TrendsWorld = { ...DEFAULT_WORLD };
const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
let client: QueryClient;
let search = '';
function Probe() {
  search = useLocation().search;
  return null;
}

const open = (more = '') =>
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/downtime/trends?${SEARCH}${more}`]}>
        <Probe />
        <Routes>
          {DOWNTIME_PAGES.map((page) => <Route key={page.path} path={page.path} element={<DowntimeAnalysisPage />} />)}
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

beforeEach(() => {
  Object.assign(world, DEFAULT_WORLD);
  actAs('SuperAdmin');
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(NOW) });
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
  vi.stubGlobal('fetch', vi.fn(async (input: string) => json(responseOf(new URL(input), world))));
});
afterEach(() => {
  client.clear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const LONG = { timeout: 4000 };
/** the first lazy load of the page chunk in a cold test run (its modules are transformed on first import) */
const COLD = { timeout: 15000 };
const paramsOf = (link: HTMLElement) => new URL(link.getAttribute('href') ?? '', 'http://app').searchParams;
const pathOf = (link: HTMLElement) => new URL(link.getAttribute('href') ?? '', 'http://app').pathname;
const trendCard = () => screen.findByRole('region', { name: /^(Downtime|Stops) by day$/ }, LONG);
const crewCard = () => screen.findByRole('region', { name: 'Crew comparison' }, LONG);
const columnOf = (name: string) => screen.findByRole('region', { name }, LONG);
const crewRows = () => screen.findAllByTestId('crew-row', {}, LONG);
const measure = () => screen.findByTestId('downtime-measure', {}, LONG);
const noticesOf = (glyph: HTMLElement) => glyph.getAttribute('aria-label') ?? '';

describe('page 16: views row, band, titles and help (rulings 1–4, 9)', () => {
  it('views row instead of Compare', async () => {
    open();
    const nav = await screen.findByRole('navigation', { name: 'Trends & comparisons views' }, LONG);
    expect(within(nav).getAllByRole('link').map((link) => link.textContent)).toEqual(['Time trend', 'Crew comparison', 'Previous-period comparison']);
    expect(within(nav).getByRole('link', { name: 'Time trend' })).toHaveAttribute('aria-current', 'page');
    expect(paramsOf(within(nav).getByRole('link', { name: 'Crew comparison' })).get('comparison')).toBe('crew');
    expect(paramsOf(within(nav).getByRole('link', { name: 'Previous-period comparison' })).get('comparison')).toBe('calendar');
    expect(screen.queryByLabelText('Compare')).toBeNull();
    expect(document.querySelector('#analysis-comparison')).toBeNull();
    expect(await screen.findByTestId('downtime-view-trends', {}, COLD)).toBeInTheDocument();
  }, 20000);

  it('band per view', async () => {
    for (const [more, trendBy] of [['', true], ['&comparison=crew', false], ['&comparison=calendar', false]] as const) {
      const view = open(more);
      const band = await screen.findByRole('group', { name: 'Downtime scope' }, LONG);
      expect(within(band).queryByText('Compare')).toBeNull();
      expect(Boolean(within(band).queryByLabelText('Trend by'))).toBe(trendBy);
      // owner 13 Dec 2026: no export on analysis pages (Reports exports)
      expect(screen.queryByTestId('downtime-export')).toBeNull();
      view.unmount();
      client.clear();
    }
  });

  it.each([
    ['', 'Downtime by day'],
    ['&comparison=crew', 'Crew comparison'],
    ['&comparison=calendar', 'Previous-period comparison'],
  ])('titles for screen readers, one help button per card (%s)', async (more, title) => {
    open(more);
    expect(await screen.findByRole('heading', { level: 2, name: title }, COLD)).toHaveClass('sr-only');
    await waitFor(() => expect(screen.getAllByTestId('figure-status').length).toBeGreaterThan(0));
    const helps = screen.getAllByRole('button', { name: /^About this card: / }).map((button) => button.getAttribute('aria-label'));
    expect(helps).toEqual([`About this card: ${title}`]);
    expect(screen.queryAllByRole('button', { name: /^About (?!this card: )/ })).toHaveLength(0);
    expect(document.body.textContent).not.toMatch(/Window comparison/);
  }, 20000);
});

describe('page 16: measure, status and note (rulings 5, 6, 8; owner 13 Dec 2026)', () => {
  it('the measure is a field of the filter row, not of the card', async () => {
    let view = open('&trend=day');
    const trend = await trendCard();
    const field = await measure();
    expect(screen.getByTestId('view-fields')).toContainElement(field);
    expect(trend).not.toContainElement(field);
    expect(within(trend).queryByRole('radio')).toBeNull();
    expect(field).toHaveValue('duration');
    fireEvent.change(field, { target: { value: 'frequency' } });
    await waitFor(() => expect(new URLSearchParams(search).get('metric')).toBe('frequency'));
    expect(new URLSearchParams(search).get('units')).toBe('u1');
    expect(new URLSearchParams(search).get('window')).toBe('30d');
    expect(await screen.findByRole('heading', { level: 2, name: 'Stops by day' }, LONG)).toBeInTheDocument();
    view.unmount();
    view = open('&comparison=crew&metric=frequency');
    const crew = await crewCard();
    await crewRows();
    expect(within(crew).getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual(['Crew', 'Stops', 'Share', 'Periods']);
    expect(within(crew).getByRole('table', { name: 'Stops by crew' })).toBeInTheDocument();
    fireEvent.change(await measure(), { target: { value: 'duration' } });
    await waitFor(() => expect(new URLSearchParams(search).has('metric')).toBe(false));
    expect(new URLSearchParams(search).get('comparison')).toBe('crew');
    expect(await within(crew).findByRole('table', { name: 'Downtime by crew' })).toBeInTheDocument();
    view.unmount();
    open('&comparison=calendar');
    await columnOf('This window');
    expect(screen.queryByTestId('downtime-measure')).toBeNull();
  });

  it('one badge, one "!" and no text row above the chart; no values table', async () => {
    const view = open();
    const trend = await trendCard();
    await waitFor(() => expect(within(trend).getAllByTestId('figure-status')).toHaveLength(1));
    expect(within(trend).getByTestId('figure-status')).toHaveTextContent(/^Provisional$/);
    expect(screen.getAllByTestId('figure-status')).toHaveLength(1);
    const glyph = within(trend).getByTestId('downtime-trend-notices');
    expect(noticesOf(glyph)).toContain('Totals are incomplete: 98 % of periods calculated (1 period not calculated yet)');
    expect(noticesOf(glyph)).toContain('calendar basis in the Downtime summary');
    expect(screen.queryByTestId('snapshot-incomplete')).toBeNull();
    expect(within(trend).queryByText('View values')).toBeNull();
    expect(within(trend).queryByRole('table')).toBeNull();
    view.unmount();
    client.clear();
    world.provisional = false;
    open('&approved=1');
    await measure();
    expect(await screen.findByTestId('trend-chart', {}, LONG)).toBeInTheDocument();
    expect(screen.queryByTestId('figure-status')).toBeNull();
  });
});

describe('page 16: crew rows and the empty texts (rulings 13, 18, 19)', () => {
  it('crew rows drill', async () => {
    open('&comparison=crew&products=p1&class=planned');
    await crewRows();
    const crewA = screen.getByRole('link', { name: 'Crew A' });
    expect(crewA.closest('tr')).toHaveClass('cursor-pointer');
    expect(crewA).toHaveAttribute('data-testid', 'crew-row');
    expect(pathOf(crewA)).toBe('/downtime/causes');
    const params = paramsOf(crewA);
    expect(params.get('analysis')).toBe('reasons');
    expect(params.get('crews')).toBe('c1');
    expect(params.get('units')).toBe('u1');
    // the header's window (30 days, adopted from the link) is never written to a link: the next page reads the header too
    expect(params.get('window')).toBeNull();
    expect(params.get('from')).toBeNull();
    expect(params.get('products')).toBe('p1');
    expect(params.get('class')).toBe('planned');
    expect(paramsOf(screen.getByRole('link', { name: 'Unknown crew' })).get('crews')).toBe('c9');
    const none = screen.getByText('No crew');
    expect(none.closest('a')).toBeNull();
    expect(none).toHaveAttribute('title', 'Periods without a crew rotation: no filter for them');
    expect(none.closest('td')).toHaveTextContent(/^No crew$/);
  });

  it('nothing calculated', async () => {
    world.empty = true;
    let view = open();
    expect(await within(await trendCard()).findByTestId('card-empty', {}, LONG)).toHaveTextContent(/^No calculated period in this window\.$/);
    view.unmount();
    view = open('&comparison=crew');
    expect(await within(await crewCard()).findByTestId('card-empty')).toHaveTextContent(/^No calculated period in this window\.$/);
    view.unmount();
    client.clear();
    Object.assign(world, { empty: false, noStops: true });
    view = open();
    expect(await within(await trendCard()).findByTestId('card-empty')).toHaveTextContent(/^No downtime in this window\.$/);
    view.unmount();
    open('&comparison=crew');
    expect(await within(await crewCard()).findByTestId('card-empty')).toHaveTextContent(/^No downtime in this window\.$/);
  });
});

describe('page 16: previous-period comparison (rulings 7, 8, 14–16)', () => {
  it('previous window empty', async () => {
    open('&comparison=calendar');
    const previous = await columnOf('Previous window');
    expect(await within(previous).findByText('No calculated period in this window.', {}, LONG)).toBeInTheDocument();
    expect(within(previous).getByRole('heading', { level: 3 })).toHaveTextContent(/^Previous window$/);
    expect(previous).toHaveTextContent('13 Sep – 12 Oct 2026');
    expect(within(previous).queryByTestId('figure-status')).toBeNull();
    expect(within(previous).queryByTestId('window-previous-notices')).toBeNull();
    expect(within(previous).queryByTestId('kpi-downtime_total')).toBeNull();
    expect(document.body.textContent).not.toMatch(/Previous last/);
  });

  it('this window', async () => {
    open('&comparison=calendar');
    const chosen = await columnOf('This window');
    await within(chosen).findByTestId('kpi-downtime_total', {}, LONG);
    expect(within(chosen).getAllByTestId('figure-status')).toHaveLength(1);
    expect(within(chosen).getByTestId('figure-status')).toHaveTextContent(/^Provisional$/);
    const notices = noticesOf(within(chosen).getByTestId('window-this-notices'));
    expect(notices).toContain('Totals are incomplete: 98 % of periods calculated (1 period not calculated yet)');
    expect(notices).toContain('40 periods in this window');
    expect(notices).toContain('Data covers');
    expect(notices).not.toMatch(/calendar basis|not classed planned or unplanned/);
    expect(within(chosen).queryByTestId('snapshot-incomplete')).toBeNull();
    // the whole KPI card opens Stop records of the header's window (never written to the link)
    const drill = within(chosen).getByTestId('kpi-downtime_total-card');
    expect(pathOf(drill)).toBe('/downtime/stops');
    expect(paramsOf(drill).get('units')).toBe('u1');
    expect(paramsOf(drill).get('window')).toBeNull();
  });

  it('previous window filled', async () => {
    world.previous = 'approved';
    open('&comparison=calendar');
    const previous = await columnOf('Previous window');
    const status = await within(previous).findByTestId('figure-status', {}, LONG);
    expect(status).toHaveTextContent(/^Approved$/);
    expect(status).toHaveAttribute('data-tone', 'success');
    expect(within(previous).queryByTestId('window-previous-notices')).toBeNull();
    const params = paramsOf(within(previous).getByTestId('kpi-stop_count-card'));
    expect(params.get('from')).toBe(PREVIOUS_FROM);
    expect(params.get('to')).toBe(THIS_FROM);
    expect(params.get('window')).toBe('Chosen dates');
  });
});

describe('page 16: no foot strip (owner 9 Dec 2026, was ruling 20)', () => {
  it('no foot strip and no "Next" link on any comparison', async () => {
    for (const extra of ['', '&comparison=crew', '&comparison=calendar']) {
      const view = open(extra);
      await screen.findByTestId('downtime-view-trends', {}, LONG);
      expect(screen.queryByTestId('downtime-foot-strip')).toBeNull();
      expect(screen.queryByRole('link', { name: /^Next: / })).toBeNull();
      view.unmount();
    }
  });
});

describe('page 16: days accounted per day (4.10a, F4; owner 13 Dec 2026, round 3)', () => {
  const F4 = 'Recorded as one daily total, so no shift or crew figures: 4 Nov';

  it('the crew card says so in its one "!", not above its table; a day trend does not', async () => {
    world.dayAccounted = true;
    const view = open('&comparison=crew');
    const crew = await crewCard();
    await crewRows();
    await waitFor(() => expect(noticesOf(within(crew).getByTestId('crew-comparison-notices'))).toContain(F4));
    expect(within(crew).getAllByTestId(/notices$/)).toHaveLength(1);
    expect(within(crew).queryByTestId('day-accounted-note')).toBeNull();
    view.unmount();
    open();
    const trend = await trendCard();
    await waitFor(() => expect(within(trend).getByTestId('figure-status')).toBeInTheDocument());
    expect(noticesOf(within(trend).getByTestId('downtime-trend-notices'))).not.toContain('daily total');
  });
});

describe('page 16: by shift and over a year (owner 13 Dec 2026)', () => {
  it('by shift: one line per shift for the picked class, the class picker in the filter row', async () => {
    open('&trend=shift');
    const picker = await screen.findByTestId('downtime-shift-class', {}, LONG);
    expect(screen.getByTestId('view-fields')).toContainElement(picker);
    expect(picker).toHaveValue('unplanned');
    expect([...picker.querySelectorAll('option')].map((option) => option.textContent)).toEqual(['Planned by shift', 'Unplanned by shift', 'External by shift', 'Not classified by shift']);
    expect(await screen.findByTestId('shift-trend-chart', {}, LONG)).toBeInTheDocument();
    expect(screen.queryByTestId('trend-chart')).toBeNull();
  });

  it('one class chosen in the band: no picker', async () => {
    open('&trend=shift&class=planned');
    await screen.findByTestId('shift-trend-chart', {}, LONG);
    expect(screen.queryByTestId('downtime-shift-class')).toBeNull();
  });
});
