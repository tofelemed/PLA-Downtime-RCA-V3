import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import { DOWNTIME_PAGES } from '@/features/analysis-navigation/analysis-pages';
import { actAs } from '@/test/acting-user';
import { DEFAULT_WORLD, FROM, responseOf, TO, WINDOW, type CausesWorld } from './page15-test-fixtures';

const accounting = { declared: false, loading: false };

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));
vi.mock('@/features/event-hub/event-hub-frame', () => ({ EventHubFrame: ({ children }: { children: ReactNode }) => children }));
vi.mock('@/features/accounting-mode/use-loss-accounting-mode', () => ({ useLossAccountingMode: () => ({ isDeclared: accounting.declared, isDay: false, isLoading: accounting.loading }) }));
vi.mock('@/features/event-hub/use-event-hub-env', async () => {
  const { CODES } = await import('./page15-test-fixtures');
  const nameOf = (id: string | null) => CODES.find((code) => code.id === id);
  return {
    useEventHubEnv: () => ({
      tenantId: 'tenant-a', timezone: 'Asia/Tehran', timezoneIsFallback: false, unitsLoading: false, allReasonCodes: CODES, reasonCodes: CODES,
      units: [{ id: 'u1', code: 'X1', name: 'HDPE Extruder 1', siteId: null }], unitName: () => 'HDPE Extruder 1',
      reasonName: (id: string | null) => { const code = nameOf(id); return code ? `${code.code} · ${code.name}` : '—'; },
    }),
  };
});

const { DowntimeAnalysisPage } = await import('./downtime-page');

const world: CausesWorld = { ...DEFAULT_WORLD };
const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
let client: QueryClient;
let calls: URL[];
let search = '';
function Probe() {
  search = useLocation().search;
  return null;
}

const open = (more = '') =>
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/downtime/causes?${WINDOW}${more}`]}>
        <Probe />
        <Routes>
          {DOWNTIME_PAGES.map((page) => <Route key={page.path} path={page.path} element={<DowntimeAnalysisPage />} />)}
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

beforeEach(() => {
  Object.assign(world, DEFAULT_WORLD);
  Object.assign(accounting, { declared: false, loading: false });
  calls = [];
  actAs('SuperAdmin');
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(TO) });
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
  vi.stubGlobal('fetch', vi.fn(async (input: string) => {
    const url = new URL(input);
    calls.push(url);
    return json(responseOf(url, world));
  }));
});
afterEach(() => {
  client.clear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const LONG = { timeout: 4000 };
const paramsOf = (link: HTMLElement) => new URL(link.getAttribute('href') ?? '', 'http://app').searchParams;
const viewsRow = () => screen.findByRole('navigation', { name: 'Causes & Pareto views' }, LONG);
const linkTexts = (nav: HTMLElement) => within(nav).getAllByRole('link').map((link) => link.textContent);
const bars = () => screen.findAllByTestId('pareto-bar', {}, LONG);
const emptyText = async () => (await screen.findByTestId('card-empty', {}, LONG)).textContent;

describe('page 15: the views row (rulings 1–3, 25)', () => {
  it('views row on a computed plant', async () => {
    open();
    const nav = await viewsRow();
    expect(linkTexts(nav)).toEqual(['Lost production', 'Downtime reasons', 'Assets / bad actors']);
    expect(within(nav).getByRole('link', { name: 'Lost production' })).toHaveAttribute('aria-current', 'page');
    expect(paramsOf(within(nav).getByRole('link', { name: 'Downtime reasons' })).get('analysis')).toBe('reasons');
    expect(screen.queryByLabelText('Rank by')).toBeNull();
    expect(await screen.findByTestId('lost-production', {}, LONG)).toBeInTheDocument();
  });

  it('views row on a declared plant', async () => {
    accounting.declared = true;
    open();
    const nav = await viewsRow();
    expect(linkTexts(nav)).toEqual(['Downtime reasons', 'Assets / bad actors', 'Lost production']);
    expect(within(nav).getByRole('link', { name: 'Downtime reasons' })).toHaveAttribute('aria-current', 'page');
    expect(new URLSearchParams(search).has('analysis')).toBe(false);
    expect(paramsOf(within(nav).getByRole('link', { name: 'Lost production' })).get('analysis')).toBe('lost-production');
    expect(await screen.findByTestId('reason-pareto', {}, LONG)).toBeInTheDocument();
  });

  it('waits for the accounting mode', async () => {
    accounting.loading = true;
    const { unmount } = open();
    expect(await screen.findByTestId('causes-mode-loading', {}, LONG)).toBeInTheDocument();
    await waitFor(() => expect(calls.length).toBeGreaterThan(0));
    expect(calls.some((url) => /\/reports\/(loss-tree|downtime)$/.test(url.pathname))).toBe(false);
    expect(screen.queryByTestId('lost-production')).toBeNull();
    unmount();
    open('&analysis=reasons');
    expect(await screen.findByTestId('reason-pareto', {}, LONG)).toBeInTheDocument();
  });

  it('foot strip', async () => {
    const next = async () => within(await screen.findByTestId('downtime-foot-strip', {}, LONG)).getByRole('link', { name: /^Next: / });
    let view = open();
    const toReasons = await next();
    expect(toReasons).toHaveTextContent('Next: Downtime reasons →');
    expect(paramsOf(toReasons).get('units')).toBe('u1');
    view.unmount();
    view = open('&analysis=assets');
    expect(await next()).toHaveTextContent('Next: Trends & comparisons →');
    view.unmount();
    accounting.declared = true;
    view = open();
    expect(await next()).toHaveTextContent('Next: Assets / bad actors →');
    view.unmount();
    open('&analysis=lost-production');
    expect(await next()).toHaveTextContent('Next: Trends & comparisons →');
  });
});

describe('page 15: band, titles, help and status (rulings 4–9)', () => {
  it('band per view', async () => {
    let view = open();
    let band = await screen.findByRole('group', { name: 'Downtime scope' }, LONG);
    await screen.findByTestId('lost-production');
    expect(within(band).queryByRole('combobox', { name: 'Products' })).toBeNull();
    expect(within(band).queryByLabelText('Schedule class')).toBeNull();
    expect(within(band).queryByRole('checkbox', { name: 'Include micro-stops' })).toBeNull();
    expect(screen.queryByTestId('downtime-export')).toBeNull();
    view.unmount();
    view = open('&analysis=reasons');
    band = await screen.findByRole('group', { name: 'Downtime scope' }, LONG);
    expect(within(band).getByRole('combobox', { name: 'Products' })).toBeInTheDocument();
    expect(within(band).getByLabelText('Schedule class')).toBeInTheDocument();
    expect(within(band).getByRole('checkbox', { name: 'Include micro-stops' })).toBeInTheDocument();
    expect(screen.queryByTestId('downtime-export')).toBeNull();
    view.unmount();
    view = open('&analysis=assets');
    band = await screen.findByRole('group', { name: 'Downtime scope' }, LONG);
    const exporter = await within(band).findByTestId('downtime-export');
    expect((band.querySelector('[data-band-line="1"]') as HTMLElement).lastElementChild).toContainElement(exporter);
    view.unmount();
    actAs('operator');
    open('&analysis=assets');
    await screen.findByTestId('bad-actors', {}, LONG);
    expect(screen.queryByTestId('downtime-export')).toBeNull();
  });

  it.each([
    ['', 'Lost production by stop reason'],
    ['&analysis=reasons', 'Downtime by reason'],
    ['&analysis=reasons&metric=frequency', 'Stops by reason'],
    ['&analysis=assets', 'Asset bad actors'],
  ])('titles read by screen readers only (%s)', async (more, title) => {
    open(more);
    expect(await screen.findByRole('heading', { level: 2, name: title }, LONG)).toHaveClass('sr-only');
  });

  it('the stops list keeps its visible title', async () => {
    open('&analysis=reasons&drill=uncoded');
    expect(await screen.findByRole('heading', { level: 2, name: 'Stops · Not coded' }, LONG)).not.toHaveClass('sr-only');
  });

  it.each([
    ['', 'lost-production', ['Lost production by stop reason']],
    ['&analysis=reasons', 'reason-pareto', ['Downtime by reason']],
    ['&analysis=assets', 'bad-actors', ['Asset bad actors']],
    ['&analysis=reasons&drill=uncoded', 'drill-events', ['Downtime by reason', 'Stops · Not coded']],
  ])('one help button per card (%s)', async (more, testId, titles) => {
    open(more);
    await screen.findByTestId(testId, {}, LONG);
    await waitFor(() => expect(screen.getAllByTestId('figure-status').length).toBeGreaterThan(0));
    const helps = screen.getAllByRole('button', { name: /^About this card: / }).map((button) => button.getAttribute('aria-label'));
    expect(helps).toEqual(titles.map((title) => `About this card: ${title}`));
    expect(screen.queryAllByRole('button', { name: /^About (?!this card: )/ })).toHaveLength(0);
  });

  it('one badge, one note', async () => {
    let view = open('&analysis=reasons');
    await bars();
    expect(screen.getAllByTestId('figure-status')).toHaveLength(1);
    expect(screen.getByTestId('figure-status')).toHaveTextContent('Provisional');
    expect(screen.getByTestId('figure-status')).toHaveAttribute('data-tone', 'warning');
    const note = screen.getByTestId('snapshot-incomplete');
    expect(note).toHaveTextContent('98 % of periods calculated (1 period missing)');
    expect(note).toHaveTextContent('calendar basis in the Downtime summary');
    expect(document.body.textContent).not.toMatch(/Incomplete data/);
    view.unmount();
    view = open();
    await screen.findAllByTestId('loss-group', {}, LONG);
    expect(screen.getAllByTestId('figure-status')).toHaveLength(1);
    expect(screen.getByTestId('snapshot-incomplete')).not.toHaveTextContent('calendar basis');
    view.unmount();
    view = open('&analysis=assets');
    await screen.findAllByTestId('bad-actor', {}, LONG);
    expect(screen.getAllByTestId('figure-status')).toHaveLength(1);
    view.unmount();
    world.provisional = false;
    open('&analysis=reasons&approved=1');
    await bars();
    expect(screen.queryByTestId('figure-status')).toBeNull();
  });
});

describe('page 15: the reason card (rulings 6, 10–12, 19, 20)', () => {
  it('level path', async () => {
    const view = open('&analysis=reasons');
    let path = await screen.findByTestId('pareto-breadcrumb', {}, LONG);
    expect(within(path).getByText('All reasons')).toHaveAttribute('aria-current', 'location');
    expect(within(path).queryByRole('button')).toBeNull();
    view.unmount();
    open('&analysis=reasons&reasons=mech');
    path = await screen.findByTestId('pareto-breadcrumb', {}, LONG);
    expect(within(path).getByRole('button', { name: 'All reasons' })).toBeInTheDocument();
    expect(within(path).getByText('MECHANICAL · Mechanical')).toHaveAttribute('aria-current', 'location');
  });

  it('reason table', async () => {
    open('&analysis=reasons');
    const found = await bars();
    const table = screen.getByRole('table', { name: 'Reasons, largest first' });
    expect(within(table).getAllByRole('columnheader').map((cell) => cell.getAttribute('aria-label') ?? cell.textContent)).toEqual(['Reason', 'Downtime', 'Share', 'Cumulative', 'Investigate']);
    expect(found[0]).toHaveTextContent(/^SPEED-LOSS · Reduced extrusion rate$/);
    expect(found[0]).toHaveAttribute('data-key', 'speed');
    const mech = found.find((bar) => bar.dataset.key === 'mech') as HTMLElement;
    expect(mech.textContent).toMatch(/ ›$/);
    expect(mech).toHaveAccessibleName('Show the sub-reasons of MECHANICAL · Mechanical');
    const uncoded = found.find((bar) => bar.dataset.key === '') as HTMLElement;
    expect(uncoded).toHaveAccessibleName('List the stops of Not coded');
    expect(within(uncoded.closest('tr') as HTMLElement).queryByTestId('start-rca')).toBeNull();
    expect(table).not.toHaveTextContent('Σ');
    expect(within(table).getAllByTestId('pareto-cumulative').at(-1)).toHaveTextContent(/^100\.0 %$/);
    fireEvent.click(within(mech.closest('tr') as HTMLElement).getByTestId('pareto-value'));
    await waitFor(() => expect(new URLSearchParams(search).get('reasons')).toBe('mech'));
  });

  it('reason table by frequency heads the figure "Stops"', async () => {
    open('&analysis=reasons&metric=frequency');
    await bars();
    expect(within(screen.getByRole('table', { name: 'Reasons, largest first' })).getAllByRole('columnheader')[1]).toHaveTextContent('Stops');
  });

  it('stops list', async () => {
    let view = open('&analysis=reasons&drill=uncoded');
    let list = await screen.findByRole('region', { name: 'Stops · Not coded' }, LONG);
    expect(within(list).getByTestId('drill-figure')).toHaveTextContent('19 h 20 min');
    view.unmount();
    actAs('operator');
    view = open('&analysis=reasons&drill=uncoded');
    list = await screen.findByRole('region', { name: 'Stops · Not coded' }, LONG);
    expect((await within(list).findAllByTestId('event-code', {}, LONG)).length).toBeGreaterThan(0);
    view.unmount();
    actAs('production_accountant');
    open('&analysis=reasons&drill=uncoded');
    list = await screen.findByRole('region', { name: 'Stops · Not coded' }, LONG);
    await within(list).findAllByTestId('event-duration', {}, LONG);
    expect(within(list).queryByTestId('event-code')).toBeNull();
    fireEvent.click(within(list).getByRole('button', { name: 'Close list' }));
    await waitFor(() => expect(new URLSearchParams(search).has('drill')).toBe(false));
  });
});

describe('page 15: lost production (rulings 14–17)', () => {
  it('lost production rows drill', async () => {
    open('&class=planned&products=p1');
    const groups = await screen.findAllByTestId('loss-group', {}, LONG);
    const byKey = (key: string) => groups.find((group) => group.dataset.key === key) as HTMLElement;
    const reason = paramsOf(byKey('r1'));
    expect(byKey('r1').tagName).toBe('A');
    expect(new URL(byKey('r1').getAttribute('href') ?? '', 'http://app').pathname).toBe('/events');
    expect([reason.get('kinds'), reason.get('reasons'), reason.get('units'), reason.get('from'), reason.get('to')]).toEqual(['downtime', 'r1', 'u1', FROM, TO]);
    for (const key of ['class', 'classes', 'products']) expect(reason.has(key)).toBe(false);
    expect(paramsOf(byKey('')).get('coding')).toBe('uncoded');
    expect(byKey('r4').tagName).not.toBe('A');
    expect(within(byKey('r4')).getByTestId('loss-group-no-link')).toHaveTextContent(/^Manual line, no event$/);
  });

  it('lost value names its view', async () => {
    open();
    fireEvent.click(await screen.findByTestId('lost-production-value', {}, LONG));
    const table = await screen.findByTestId('lost-production-table-USD', {}, LONG);
    expect(within(table).getByRole('columnheader', { name: 'Amount (USD) · Economic impact (policy default)' })).toBeInTheDocument();
  });

  it('left-out reasons', async () => {
    const view = open();
    await screen.findAllByTestId('loss-group', {}, LONG);
    expect(screen.getByText('2 smaller groups not listed; totals cover every group.')).toBeInTheDocument();
    view.unmount();
    world.truncated = 0;
    client.clear();
    open();
    await screen.findAllByTestId('loss-group', {}, LONG);
    expect(screen.queryByText(/smaller groups? not listed/)).toBeNull();
  });

  it('declared empty text', async () => {
    accounting.declared = true;
    world.noGroups = true;
    const view = open('&analysis=lost-production');
    expect(await emptyText()).toBe('No declared availability loss in this window. On this declared plant stops carry no lost production; Downtime reasons shows stopped time and stop count.');
    view.unmount();
    Object.assign(world, { noGroups: false, nothingCalculated: true });
    client.clear();
    open('&analysis=lost-production');
    expect(await emptyText()).toBe('No calculated period in this window.');
  });

  it('a declared plant lists its declared availability loss lines like any other', async () => {
    accounting.declared = true;
    open('&analysis=lost-production');
    expect(await screen.findAllByTestId('loss-group', {}, LONG)).toHaveLength(4);
    expect(screen.queryByTestId('card-empty')).toBeNull();
  });
});

describe('page 15: assets, empty states and roles (rulings 18, 21, 28)', () => {
  it('asset rows drill', async () => {
    const view = open('&analysis=assets');
    const table = await screen.findByRole('table', { name: 'Downtime by asset' }, LONG);
    const asset = paramsOf(await within(table).findByRole('link', { name: 'Gear pump' }));
    expect([asset.get('assets'), asset.get('kinds'), asset.get('units'), asset.get('from'), asset.get('to')]).toEqual(['p1', 'downtime', 'u1', FROM, TO]);
    expect(asset.has('classes')).toBe(false);
    const none = within(table).getByText('No asset').closest('tr') as HTMLElement;
    expect(none).toHaveTextContent('Stops with no asset: no list of their own');
    expect(within(none).queryByRole('link')).toBeNull();
    expect(within(none).queryByTestId('start-rca')).toBeNull();
    view.unmount();
    open('&analysis=assets&class=unplanned');
    const unplanned = await screen.findByRole('table', { name: 'Downtime by asset' }, LONG);
    expect(paramsOf(await within(unplanned).findByRole('link', { name: 'Gear pump' })).get('classes')).toBe('unplanned');
  });

  it.each([
    ['', 'No availability losses in this scope.'],
    ['&analysis=reasons', 'No coded or uncoded downtime in the calculated periods.'],
    ['&analysis=assets', 'No asset downtime in this window.'],
  ])('nothing calculated (%s)', async (more, own) => {
    world.nothingCalculated = true;
    const view = open(more);
    expect(await emptyText()).toBe('No calculated period in this window.');
    view.unmount();
    Object.assign(world, { nothingCalculated: false, noGroups: true });
    client.clear();
    open(more);
    expect(await emptyText()).toBe(own);
  });

  it('roles', async () => {
    actAs('operator');
    let view = open();
    await screen.findAllByTestId('loss-group', {}, LONG);
    expect(screen.queryByTestId('lost-production-value')).toBeNull();
    view.unmount();
    view = open('&analysis=reasons');
    await bars();
    expect(screen.queryAllByTestId('start-rca')).toHaveLength(0);
    view.unmount();
    actAs('reliability_engineer');
    view = open('&analysis=reasons');
    await bars();
    expect(screen.getAllByTestId('start-rca')).toHaveLength(6);
    view.unmount();
    view = open('&analysis=assets');
    await screen.findAllByTestId('bad-actor', {}, LONG);
    expect(screen.getAllByTestId('start-rca')).toHaveLength(2);
    view.unmount();
    actAs('production_engineer');
    view = open('&analysis=reasons&drill=uncoded');
    expect((await screen.findAllByTestId('event-code', {}, LONG)).length).toBeGreaterThan(0);
    expect(screen.queryAllByTestId('start-rca')).toHaveLength(0);
  });
});
