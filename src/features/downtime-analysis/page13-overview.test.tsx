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
  await screen.findByTestId('figures-headline');
  return summaryCard();
};
const order = (nodes: Element[]) => nodes.slice(1).every((node, i) => nodes[i].compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING);

describe('page 13: header, band and status', () => {
  it('header is the eyebrow and the title', async () => {
    openDowntime(WINDOW);
    const h1 = await screen.findByRole('heading', { level: 1 });
    expect(h1).toHaveTextContent(/^Overview$/);
    const header = h1.closest('header') as HTMLElement;
    expect(header).toHaveTextContent(/^Downtime analysis/);
    expect(document.title).toMatch(/^Downtime analysis · Overview/);
    expect(within(header).queryByRole('button')).toBeNull();
    expect(within(header).queryByTestId('figure-status')).toBeNull();
  });

  it('band: line 1 the scope with the export at its far end, line 2 the filters', async () => {
    openDowntime(WINDOW);
    const band = await screen.findByRole('group', { name: 'Downtime scope' });
    await waitFor(() => expect(within(band).getByLabelText('From')).toBeInTheDocument());
    const line1 = band.querySelector('[data-band-line="1"]') as HTMLElement;
    const line2 = within(band).getByRole('group', { name: 'Filters' });
    const scope = [within(line1).getByRole('combobox', { name: 'Units' }), within(line1).getByLabelText('Window'), within(line1).getByLabelText('From'), within(line1).getByLabelText('To'), within(line1).getByLabelText('Revision'), within(line1).getByTestId('downtime-export')];
    expect(order(scope)).toBe(true);
    const filters = [
      within(line2).getByRole('combobox', { name: 'Products' }), within(line2).getByRole('combobox', { name: 'Shifts' }), within(line2).getByRole('combobox', { name: 'Crews' }),
      within(line2).getByLabelText('Schedule class'), within(line2).getByRole('checkbox', { name: 'Include micro-stops' }),
    ];
    expect(order(filters)).toBe(true);
    for (const [name, text] of [['Units', 'HDPE Extruder 1'], ['Products', 'All products'], ['Shifts', 'All shifts'], ['Crews', 'All crews']]) {
      expect(within(band).getByRole('combobox', { name })).toHaveAttribute('placeholder', text);
    }
    expect(screen.queryByRole('button', { name: /^Units:/ })).toBeNull();
  });

  it('selects are named by their options', async () => {
    openDowntime('window=30d');
    const band = await screen.findByRole('group', { name: 'Downtime scope' });
    expect(within(band).getByRole('combobox', { name: 'Units' })).toHaveAttribute('placeholder', 'All units');
    for (const [label, first] of [['Schedule class', 'All classes'], ['Window', 'Last 24 h'], ['Revision', 'Approved only']]) {
      const select = within(band).getByLabelText(label) as HTMLSelectElement;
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

  it('one help button per card', async () => {
    openDowntime(WINDOW);
    await loaded();
    expect(screen.getByRole('button', { name: 'About this card: Downtime summary' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'About this card: Downtime by day' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^About / })).toHaveLength(2);
  });

  it('summary help parts in order, with the data basis', async () => {
    openDowntime(WINDOW);
    await loaded();
    fireEvent.click(screen.getByRole('button', { name: 'About this card: Downtime summary' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'What it shows', 'How the figures fit together', 'Figures', 'Where the figures lead', 'Micro-stops', 'When figures are missing', 'Calendar basis', 'Data basis',
    ]);
    expect(dialog).toHaveTextContent('42 calculation runs · OEE policy v2 · 98 % of periods calculated · as of 12 Nov 02:28');
    expect(dialog).toHaveTextContent('Now: 7 d 16 h = 28 h 50 min + 3 d 17 h + 14 h 59 min + 2 d 4 h + 0 s');
  });
});

describe('page 13: the summary card', () => {
  it('one note with its clauses', async () => {
    openDowntime(WINDOW);
    await loaded();
    const note = screen.getByTestId('snapshot-incomplete');
    expect(screen.getAllByTestId('snapshot-incomplete')).toHaveLength(1);
    expect(note).toHaveTextContent(/^Totals are incomplete:/);
    expect(note).toHaveTextContent('98 % of periods calculated (1 period not calculated yet)');
    expect(note).toHaveTextContent('calendar basis below');
    expect(within(note).getByTestId('data-coverage-no-plan')).toHaveTextContent('40 periods in this window: No approved plan or declared target covers this period');
    expect(within(note).getByTestId('data-coverage')).toHaveTextContent('data covers 5 % of the window');
    expect(within(note).getByTestId('unknown-lower-bound')).toBeInTheDocument();
    expect(within(note).getByRole('link', { name: 'Plans' })).toHaveAttribute('href', '/planning');
    expect(screen.queryByText(/Incomplete data/)).toBeNull();
  });

  it('three rows, no disclosure', async () => {
    openDowntime(WINDOW);
    const summary = await loaded();
    expect(screen.queryByText('More downtime figures')).toBeNull();
    expect(within(summary).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Stop time split', 'Other figures']);
    const metrics = (row: string) => [...screen.getByTestId(row).querySelectorAll('[data-value]')].map((tile) => tile.getAttribute('data-testid'));
    expect(metrics('figures-split')).toEqual(['kpi-downtime_planned', 'kpi-downtime_unplanned', 'kpi-downtime_external', 'kpi-unknown_time', 'kpi-microstop_time']);
    expect(metrics('figures-headline')).toEqual(['kpi-downtime_total', 'kpi-stop_count', 'kpi-scheduled_availability', 'kpi-coded_downtime_ratio']);
    expect(within(screen.getByTestId('kpi-unknown_time')).getByText('Not classified')).toBeInTheDocument();
    expect(within(screen.getByTestId('figures-headline')).getByTestId('kpi-downtime_total')).toHaveTextContent('7 d 16 h');
  });

  it('tiles drill to their records', async () => {
    openDowntime(WINDOW);
    await loaded();
    const hrefOf = (testId: string, name: string) => new URL(within(within(screen.getByTestId('figures-headline')).getByTestId(testId)).getByRole('link', { name }).getAttribute('href') ?? '', 'http://app');
    const total = hrefOf('kpi-downtime_total', 'Stop records');
    expect(total.pathname).toBe('/downtime/stops');
    expect(total.searchParams.get('units')).toBe('u1');
    expect(total.searchParams.get('from')).toBe('2026-10-13T02:30:00.000Z');
    const planned = new URL(within(screen.getByTestId('kpi-downtime_planned')).getByRole('link', { name: 'Stop records' }).getAttribute('href') ?? '', 'http://app');
    expect(planned.searchParams.get('class')).toBe('planned');
    const toCode = hrefOf('kpi-coded_downtime_ratio', 'To code');
    expect(`${toCode.pathname}?${toCode.searchParams}`).toMatch(/^\/events\?kinds=downtime&coding=uncoded&/);
    for (const metric of ['microstop_time', 'downtime_equivalent', 'downtime_maintenance_overrun']) expect(within(screen.getByTestId(`kpi-${metric}`)).queryByRole('link')).toBeNull();
    const calendar = screen.getByRole('region', { name: 'Calendar basis' });
    expect(within(within(calendar).getByTestId('kpi-calendar-mtbf')).queryByRole('link')).toBeNull();
    expect(within(within(calendar).getByTestId('kpi-calendar-mtbf')).getByText('No failures in the window')).toBeInTheDocument();
  });

  it('a missing figure says why on screen', async () => {
    openDowntime(WINDOW.replace('units=u1', 'units=u1&class=planned'));
    await loaded();
    const headline = screen.getByTestId('figures-headline');
    const availability = within(headline).getByTestId('kpi-scheduled_availability');
    expect(availability).toHaveTextContent('—');
    expect(availability).toHaveTextContent('Not available');
    expect(within(headline).getAllByText('Not available: not split by schedule class.')).toHaveLength(1);
    for (const tile of summaryCard().querySelectorAll('[data-value]')) expect(tile).not.toHaveTextContent(/not split by schedule class/i);
    expect(within(availability).queryByRole('link')).toBeNull();
  });

  it('no calculated period: one message', async () => {
    world.empty = true;
    openDowntime(WINDOW);
    await waitFor(() => expect(within(summaryCard()).getByText('No calculated period in this window.')).toBeInTheDocument());
    expect(screen.queryByTestId('figures-headline')).toBeNull();
    expect(within(trendCard()).getByText('No calculated period in this window.')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Calendar basis' })).toBeInTheDocument();
    expect(screen.queryByTestId('snapshot-incomplete')).toBeNull();
  });

  it('calendar basis in ranges', async () => {
    openDowntime(WINDOW);
    await loaded();
    expect(screen.getAllByTestId('calendar-basis-unit').map((unit) => unit.textContent)).toEqual(['EXT-Line2: 13 Oct – 11 Nov 2026', 'HDPE Extruder 1: 13 – 16 Oct 2026, 6 – 11 Nov 2026']);
    expect(screen.getByTestId('calendar-basis-badge')).toHaveTextContent('Calendar basis — no plan or calendar for these units/days');
  });
});

describe('page 13: trend, foot strip and roles', () => {
  it('trend names its measure', async () => {
    const { unmount } = openDowntime(WINDOW);
    await loaded();
    const trend = trendCard();
    expect(within(trend).getByRole('heading', { level: 2 })).toHaveTextContent(/^Downtime by day$/);
    expect(within(trend).getByText('View values')).toBeInTheDocument();
    await waitFor(() => expect(trend.querySelectorAll('th')[0]).toHaveTextContent(/^Day$/));
    expect(trend.querySelector('tbody tr td')).toHaveTextContent(/^17 Oct 2026$/);
    const drills = within(trend).getByText('Show what is behind a bar:').parentElement as HTMLElement;
    const classes = within(drills).getAllByRole('link').map((link) => [link.textContent, new URL(link.getAttribute('href') ?? '', 'http://app').searchParams.get('class')]);
    expect(classes).toEqual([['Planned', 'planned'], ['Unplanned', 'unplanned'], ['External', 'external'], ['Not classified', 'unknown']]);
    unmount();
    client.clear();
    openDowntime(`${WINDOW}&metric=frequency`);
    await loaded();
    expect(within(trendCard()).getByRole('heading', { level: 2 })).toHaveTextContent(/^Stops by day$/);
  });

  it('foot strip: the window once and the next tab with the same filters', async () => {
    openDowntime(WINDOW);
    const strip = await screen.findByTestId('downtime-foot-strip');
    await waitFor(() => expect(strip).toHaveTextContent('13 Oct – 11 Nov 2026'));
    const next = new URL(within(strip).getByRole('link', { name: 'Next: Stops & timeline →' }).getAttribute('href') ?? '', 'http://app');
    expect(next.pathname).toBe('/downtime/stops');
    expect(next.searchParams.get('units')).toBe('u1');
    expect(next.searchParams.get('from')).toBe('2026-10-13T02:30:00.000Z');
  });

  it('roles: no export or Plans for an operator; the accountant sees the export disabled with its reason', async () => {
    actAs('operator');
    const { unmount } = openDowntime(WINDOW);
    await loaded();
    expect(screen.queryByTestId('downtime-export')).toBeNull();
    expect(screen.queryByRole('link', { name: 'Plans' })).toBeNull();
    unmount();
    client.clear();
    actAs('production_accountant');
    openDowntime(WINDOW);
    await loaded();
    const exporter = screen.getByTestId('downtime-export');
    expect(exporter).toBeDisabled();
    expect(exporter).toHaveAttribute('title', expect.stringContaining('choose “Approved only”'));
  });
});

describe('page 13 screenshot-check fixes', () => {
  it('F3: every tile fills its row; the drill sits on its own line under the value', async () => {
    openDowntime(WINDOW);
    await loaded();
    for (const row of ['figures-headline', 'figures-split', 'figures-other']) {
      for (const cell of screen.getByTestId(row).querySelectorAll('[data-value]')) {
        expect(cell).toHaveClass('h-full');
        expect(cell.firstElementChild).toHaveClass('flex', 'h-full', 'flex-col');
      }
    }
    const total = within(screen.getByTestId('figures-headline')).getByTestId('kpi-downtime_total');
    const value = within(total).getByTestId('kpi-value');
    const link = within(total).getByRole('link', { name: 'Stop records' });
    expect(value.parentElement?.parentElement).not.toContainElement(link);
    expect(value.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('F4: no open stop: no side column; one quiet line above the full-width summary', async () => {
    openDowntime(WINDOW);
    await loaded();
    const line = await screen.findByText('Current stops: none open.');
    expect(line).toHaveAttribute('data-testid', 'current-stops');
    expect(line.compareDocumentPosition(summaryCard()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const view = screen.getByTestId('downtime-view-overview');
    expect(view.querySelector('[class*="grid-cols-[minmax(0,1fr)_20rem]"]')).toBeNull();
    expect(screen.queryByText('Current stops (0)')).toBeNull();
  });

  it('F4: an open stop keeps the column beside the summary; page 29: framed card without a count, stops only', async () => {
    world.openStop = true;
    const fetchSpy = vi.mocked(fetch);
    openDowntime(WINDOW);
    await loaded();
    const stop = await screen.findByTestId('current-stop');
    const column = screen.getByTestId('downtime-view-overview').querySelector('[class*="grid-cols-[minmax(0,1fr)_20rem]"]') as HTMLElement;
    expect(column).toContainElement(summaryCard());
    expect(column).toContainElement(stop);
    expect(screen.getByRole('heading', { level: 2, name: 'Current stops' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'About this card: Current stops' })).toBeInTheDocument();
    expect(stop).toHaveTextContent('Not coded');
    expect(within(stop).getByTestId('current-stop-elapsed').querySelector('svg')).not.toBeNull();
    expect(screen.queryByText('Current stops: none open.')).toBeNull();
    const request = fetchSpy.mock.calls.map(([input]) => new URL(String(input))).find((url) => url.searchParams.get('isOpen') === 'true');
    expect(request?.searchParams.getAll('physicalTypes')).toEqual(['downtime']);
  });
});
