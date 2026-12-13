import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import { DOWNTIME_PAGES } from '@/features/analysis-navigation/analysis-pages';
import { actAs } from '@/test/acting-user';
import { bundleBody, listBody, RUNS, WINDOW, type WorldState } from './page13-test-fixtures';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'tenant', loading: false }) }));
vi.mock('@/features/event-hub/event-hub-frame', () => ({ EventHubFrame: ({ children }: { children: ReactNode }) => children }));
vi.mock('@/features/event-hub/use-event-hub-env', () => ({
  useEventHubEnv: () => ({
    tenantId: 'tenant-a', timezone: 'Asia/Tehran', timezoneIsFallback: false, unitsLoading: false, allReasonCodes: [], reasonCodes: [],
    units: [{ id: 'u1', code: 'X1', name: 'HDPE Extruder 1', siteId: null }, { id: 'u2', code: 'X2', name: 'EXT-Line2', siteId: null }],
    unitName: (id: string) => (id === 'u2' ? 'EXT-Line2' : 'HDPE Extruder 1'), reasonName: (id: string) => id,
  }),
}));

const { DowntimeAnalysisPage } = await import('./downtime-page');

const world: WorldState = { provisional: true, empty: false, openStop: false };
const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });

let client: QueryClient;
const openDowntime = (search: string, path = '/downtime') =>
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`${path}?${search}`]}>
        <Routes>
          {DOWNTIME_PAGES.map((page) => <Route key={page.path} path={page.path} element={<DowntimeAnalysisPage />} />)}
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

beforeEach(() => {
  Object.assign(world, { provisional: true, empty: false, openStop: false });
  actAs('SuperAdmin');
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
  vi.stubGlobal('fetch', vi.fn(async (input: string) => {
    const url = new URL(input);
    return json(url.pathname.endsWith('/reports/downtime-bundle') ? bundleBody(url, world) : listBody(url, world));
  }));
});
afterEach(() => {
  client.clear();
  vi.unstubAllGlobals();
});

const summaryCard = () => screen.getByRole('region', { name: 'Downtime summary' });
const trendCard = () => screen.getByRole('region', { name: /^(Downtime|Stops) by / });
const loaded = async () => {
  await screen.findByTestId('figures-headline', {}, { timeout: 15000 });
  return summaryCard();
};
const order = (nodes: Element[]) => nodes.slice(1).every((node, i) => nodes[i].compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING);
const hrefOf = (card: HTMLElement) => new URL(card.getAttribute('href') ?? '', 'http://app');
const cardOf = (metric: string, prefix = 'kpi-') => screen.getByTestId(`${prefix}${metric}-card`);

describe('page 13 (owner 13 Dec 2026): header and filters', () => {
  it('header is the eyebrow and the title; no tab row, no export', async () => {
    openDowntime(WINDOW);
    const h1 = await screen.findByRole('heading', { level: 1 });
    expect(h1).toHaveTextContent(/^Overview$/);
    const header = h1.closest('header') as HTMLElement;
    expect(header).toHaveTextContent(/^Downtime analysis/);
    expect(document.title).toMatch(/^Downtime analysis · Overview/);
    expect(within(header).queryByTestId('figure-status')).toBeNull();
    expect(screen.queryByRole('navigation', { name: 'Downtime analysis pages' })).toBeNull();
    expect(screen.queryByTestId('downtime-export')).toBeNull();
  });

  it('the filters sit in one row under the title, in order (more than three; the window is the header\'s, round 3)', async () => {
    openDowntime(WINDOW);
    const group = await screen.findByRole('group', { name: 'Downtime scope' });
    expect(group.closest('header')).toBeNull();
    for (const gone of ['Window', 'From', 'To']) expect(within(group).queryByLabelText(gone)).toBeNull();
    const filters = [
      within(group).getByRole('combobox', { name: 'Units' }), within(group).getByRole('combobox', { name: 'Products' }), within(group).getByRole('combobox', { name: 'Shifts' }),
      within(group).getByRole('combobox', { name: 'Crews' }), within(group).getByLabelText('Revision'), within(group).getByLabelText('Schedule class'),
      within(group).getByRole('checkbox', { name: 'Include micro-stops' }),
    ];
    expect(order(filters)).toBe(true);
    for (const [name, text] of [['Units', 'HDPE Extruder 1'], ['Products', 'All products'], ['Shifts', 'All shifts'], ['Crews', 'All crews']]) {
      expect(within(group).getByRole('combobox', { name })).toHaveAttribute('placeholder', text);
    }
  });

  it('selects are named by their options', async () => {
    openDowntime('window=30d');
    const group = await screen.findByRole('group', { name: 'Downtime scope' });
    expect(within(group).getByRole('combobox', { name: 'Units' })).toHaveAttribute('placeholder', 'All units');
    for (const [label, first] of [['Schedule class', 'All classes'], ['Revision', 'Approved only']]) {
      const select = within(group).getByLabelText(label) as HTMLSelectElement;
      expect(document.querySelector(`label[for="${select.id}"]`)).toHaveClass('sr-only');
      expect([...select.options].find((option) => !option.disabled)?.text).toBe(first);
    }
  });

  it('one status badge, on the summary', async () => {
    const { unmount } = openDowntime(WINDOW);
    const summary = await loaded();
    const status = within(summary).getByTestId('snapshot-runs');
    expect(status).toHaveAttribute('data-run-ids', RUNS.join(','));
    expect(screen.getAllByText('Provisional', { ignore: 'option, script, style' })).toHaveLength(1);
    expect(within(trendCard()).queryByTestId('figure-status')).toBeNull();
    unmount();
    world.provisional = false;
    client.clear();
    const approved = openDowntime(`${WINDOW}&approved=1`);
    await loaded();
    expect(screen.queryByTestId('figure-status')).toBeNull();
    approved.unmount();
    client.clear();
    openDowntime(WINDOW);
    const shown = within(await loaded()).getByTestId('figure-status');
    expect(shown).toHaveTextContent(/^Approved$/);
    expect(shown).toHaveAttribute('data-tone', 'success');
  });

  it('one "?" on the page, the summary\'s, with the formulas only', async () => {
    openDowntime(WINDOW);
    await loaded();
    expect(screen.getAllByRole('button', { name: /^About / })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'About this card: Downtime summary' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Formulas']);
    expect(dialog).toHaveTextContent('Controllable availability = run time ÷ (scheduled time − stop time classed external)');
  });
});

describe('page 13: the summary card', () => {
  it('one "!" whose hover lists each notice; no note rows', async () => {
    openDowntime(WINDOW);
    await loaded();
    const glyph = within(summaryCard()).getByTestId('kpi-summary-notices');
    expect(screen.getAllByTestId('kpi-summary-notices')).toHaveLength(1);
    expect(glyph).toHaveAccessibleName(
      [
        'Totals are incomplete: 98 % of periods calculated (1 period not calculated yet).',
        '40 periods in this window: No approved plan or declared target covers this period.',
        'Data covers 5 % of the window.',
        'Some stop time is not classed planned or unplanned yet.',
        'Units and days without a plan or calendar are on calendar basis below.',
      ].join(' '),
    );
    expect(screen.queryByTestId('snapshot-incomplete')).toBeNull();
    expect(screen.queryByRole('link', { name: 'Plans' })).toBeNull();
  });

  it('three rows of KPI cards, the controllable availability shown by default, no switch', async () => {
    openDowntime(WINDOW);
    const summary = await loaded();
    expect(screen.queryByText('Show controllable view')).toBeNull();
    expect(within(summary).queryAllByRole('heading', { level: 3 })).toHaveLength(0);
    const metrics = (row: string) => [...screen.getByTestId(row).querySelectorAll('[data-value]')].map((tile) => tile.getAttribute('data-testid'));
    expect(metrics('figures-headline')).toEqual(['kpi-downtime_total', 'kpi-stop_count', 'kpi-scheduled_availability', 'kpi-coded_downtime_ratio', 'kpi-controllable_availability']);
    expect(metrics('figures-split')).toEqual(['kpi-downtime_planned', 'kpi-downtime_unplanned', 'kpi-downtime_external', 'kpi-unknown_time', 'kpi-microstop_time']);
    expect(within(cardOf('unknown_time')).getByText('Not classified')).toBeInTheDocument();
    expect(within(cardOf('downtime_total')).getByTestId('kpi-card-value')).toHaveTextContent('7 d 16 h');
    expect(within(cardOf('controllable_availability')).getByTestId('kpi-card-value')).toHaveTextContent('93.8 %');
  });

  it('a card is label, icon and value; its meaning is the hover line', async () => {
    openDowntime(WINDOW);
    await loaded();
    const card = cardOf('downtime_in_schedule');
    expect(card.textContent?.replace(within(card).getByRole('tooltip').textContent ?? '', '')).toBe('Downtime in schedule7 d 16 h');
    expect(within(card).getByRole('tooltip')).toHaveTextContent(/^Stop time inside the schedule/);
  });

  it('the whole card opens its records', async () => {
    openDowntime(WINDOW);
    await loaded();
    const total = hrefOf(cardOf('downtime_total'));
    expect(total.pathname).toBe('/downtime/stops');
    expect(total.searchParams.get('units')).toBe('u1');
    expect(total.searchParams.get('from')).toBe('2026-10-13T02:30:00.000Z');
    expect(hrefOf(cardOf('downtime_planned')).searchParams.get('class')).toBe('planned');
    const toCode = hrefOf(cardOf('coded_downtime_ratio'));
    expect(`${toCode.pathname}?${toCode.searchParams}`).toMatch(/^\/events\?kinds=downtime&coding=uncoded&/);
    for (const metric of ['microstop_time', 'downtime_equivalent', 'downtime_maintenance_overrun']) expect(cardOf(metric).tagName).toBe('DIV');
    const mtbf = cardOf('mtbf', 'kpi-calendar-');
    expect(mtbf.tagName).toBe('DIV');
    expect(within(mtbf).getByRole('tooltip')).toHaveTextContent(/^Not available: No failures in the window\./);
  });

  it('a missing figure is "—", its reason on hover, and opens nothing', async () => {
    openDowntime(WINDOW.replace('units=u1', 'units=u1&class=planned'));
    await loaded();
    const availability = cardOf('scheduled_availability');
    expect(within(availability).getByTestId('kpi-card-value')).toHaveTextContent(/^—$/);
    expect(within(availability).getByRole('tooltip')).toHaveTextContent(/^Not available: Not split by schedule class\./);
    expect(availability.tagName).toBe('DIV');
    expect(screen.getByTestId('kpi-summary-notices')).toHaveAccessibleName(expect.stringContaining('not shown while a schedule class is chosen'));
  });

  it('no calculated period: one message, no figures, no "Totals are incomplete"', async () => {
    world.empty = true;
    openDowntime(WINDOW);
    await waitFor(() => expect(within(summaryCard()).getByText('No calculated period in this window.')).toBeInTheDocument());
    expect(screen.queryByTestId('figures-headline')).toBeNull();
    expect(within(trendCard()).getByText('No calculated period in this window.')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Calendar basis' })).toBeInTheDocument();
    expect(screen.getByTestId('kpi-summary-notices')).not.toHaveAccessibleName(expect.stringContaining('Totals are incomplete'));
  });

  it('calendar basis: its badge, the units and days in ranges on its hover', async () => {
    openDowntime(WINDOW);
    await loaded();
    const badge = screen.getByTestId('calendar-basis-badge');
    expect(badge).toHaveTextContent('Calendar basis — no plan or calendar for these units/days');
    expect(badge).toHaveAttribute('data-units', 'EXT-Line2: 13 Oct – 11 Nov 2026 · HDPE Extruder 1: 13 – 16 Oct 2026, 6 – 11 Nov 2026');
  });
});

describe('page 13: trend, current stops and roles', () => {
  it('trend names its measure; the chart alone: no "?", values table or "Show what is behind a bar"', async () => {
    const { unmount } = openDowntime(WINDOW);
    await loaded();
    const trend = trendCard();
    expect(within(trend).getByRole('heading', { level: 2 })).toHaveTextContent(/^Downtime by day$/);
    expect(within(trend).queryByText('View values')).toBeNull();
    expect(within(trend).queryByText(/Show what is behind a bar/)).toBeNull();
    expect(within(trend).queryByRole('button', { name: /^About / })).toBeNull();
    unmount();
    client.clear();
    openDowntime(`${WINDOW}&metric=frequency`);
    await loaded();
    expect(within(trendCard()).getByRole('heading', { level: 2 })).toHaveTextContent(/^Stops by day$/);
  });

  it('a 1-year window is stepped by month, asked of the server', async () => {
    const fetchSpy = vi.mocked(fetch);
    openDowntime(`from=2025-11-12T02:30:00.000Z&to=${encodeURIComponent('2026-11-12T02:30:00.000Z')}&window=Chosen%20dates&units=u1`);
    await loaded();
    expect(within(trendCard()).getByRole('heading', { level: 2 })).toHaveTextContent(/^Downtime by month$/);
    const bundle = fetchSpy.mock.calls.map(([input]) => new URL(String(input))).find((url) => url.pathname.endsWith('/reports/downtime-bundle'));
    expect(bundle?.searchParams.getAll('views').every((token) => token.startsWith('month:'))).toBe(true);
  });

  it('no foot strip and no "Next" link', async () => {
    openDowntime(WINDOW);
    await loaded();
    expect(screen.queryByTestId('downtime-foot-strip')).toBeNull();
    expect(screen.queryByRole('link', { name: /^Next: / })).toBeNull();
  });

  it('roles: no export for an operator or the accountant', async () => {
    actAs('operator');
    const { unmount } = openDowntime(WINDOW);
    await loaded();
    expect(screen.queryByTestId('downtime-export')).toBeNull();
    unmount();
    client.clear();
    actAs('production_accountant');
    openDowntime(WINDOW);
    await loaded();
    expect(screen.queryByTestId('downtime-export')).toBeNull();
  });

  it('F4: no open stop: one quiet line above the summary', async () => {
    openDowntime(WINDOW);
    await loaded();
    const line = await screen.findByText('Current stops: none open.');
    expect(line).toHaveAttribute('data-testid', 'current-stops');
    expect(line.compareDocumentPosition(summaryCard()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByText('Current stops (0)')).toBeNull();
  });

  it('an open stop: the Current stops card above the full-width summary; framed, no count, stops only', async () => {
    world.openStop = true;
    const fetchSpy = vi.mocked(fetch);
    openDowntime(WINDOW);
    await loaded();
    const stop = await screen.findByTestId('current-stop');
    expect(stop.compareDocumentPosition(summaryCard()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByTestId('downtime-view-overview').querySelector('[class*="grid-cols-[minmax(0,1fr)_20rem]"]')).toBeNull();
    expect(screen.getByRole('heading', { level: 2, name: 'Current stops' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'About this card: Current stops' })).toBeNull();
    expect(stop).toHaveTextContent('Not coded');
    expect(within(stop).getByTestId('current-stop-elapsed').querySelector('svg')).not.toBeNull();
    expect(screen.queryByText('Current stops: none open.')).toBeNull();
    const request = fetchSpy.mock.calls.map(([input]) => new URL(String(input))).find((url) => url.searchParams.get('isOpen') === 'true');
    expect(request?.searchParams.getAll('physicalTypes')).toEqual(['downtime']);
  });
});
