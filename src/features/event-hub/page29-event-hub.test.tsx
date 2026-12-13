import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import { TooltipProvider } from '@/components/ui/tooltip';
import { actAs } from '@/test/acting-user';
import { COMPUTED_ROWS, DECLARED_ROWS, DOWNTIME_REPORT, listBody, OPEN_STOPS, REASONS, type HubWorld } from './page29-test-fixtures';

const world: HubWorld = { declared: true, rows: [], openStops: [], toCode: 6, listFails: false };

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('./event-hub-frame', () => ({ EventHubFrame: ({ children }: { children: ReactNode }) => children }));
vi.mock('./hooks/use-asset-options', () => ({ useAssetOptions: () => [] }));
vi.mock('@/api/v2/queries/units', () => ({ useShiftInstances: () => ({ data: undefined }) }));
vi.mock('@/features/ux-kit/labels/use-asset-names', () => ({ useAssetNames: () => ({ nameOf: (id: string | null | undefined) => (id === 'a1' ? 'Main drive and gearbox' : '') }) }));
vi.mock('@/api/v2/queries/reports', () => ({ useDowntimeReport: () => ({ data: DOWNTIME_REPORT, isLoading: false, isError: false, error: null, refetch: () => undefined }) }));
vi.mock('@/features/accounting-mode/use-loss-accounting-mode', () => ({ useLossAccountingMode: () => ({ isDeclared: world.declared, anyDeclared: world.declared, isDay: world.declared, isLoading: false }) }));
vi.mock('./use-event-hub-env', async (original) => ({
  ...(await original<typeof import('./use-event-hub-env')>()),
  useEventHubEnv: () => ({
    tenantId: 'tenant-a', timezone: 'UTC', timezoneIsFallback: false, unitsLoading: false, reasonCodes: [], allReasonCodes: [],
    units: [{ id: 'u1', code: 'Extruder1', name: 'HDPE Extruder 1', siteId: null }],
    unitName: () => 'HDPE Extruder 1', unitCode: () => null, reasonName: (id: string | null | undefined) => (id ? REASONS[id] ?? 'Unknown' : '—'),
  }),
}));

const { EventHubPage } = await import('./event-hub-page');

let client: QueryClient;
let calls: URL[];

const openHub = (search = '') =>
  render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <MemoryRouter initialEntries={[`/events${search}`]}>
          <Routes>
            <Route path="/events" element={<EventHubPage />} />
          </Routes>
        </MemoryRouter>
      </TooltipProvider>
    </QueryClientProvider>,
  );

const phone = (narrow: boolean) =>
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(min-width: 640px)' ? !narrow : false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));

/** A screen this many px wide: each `(min-width: N px)` query matches when N fits. */
const screenWidth = (px: number) =>
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: px >= Number(/min-width:\s*(\d+)px/.exec(query)?.[1] ?? Infinity), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));

beforeEach(() => {
  Object.assign(world, { declared: true, rows: DECLARED_ROWS, openStops: [], toCode: 6, listFails: false });
  calls = [];
  actAs('SuperAdmin');
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-11-13T08:00:00.000Z') });
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  window.localStorage.clear();
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
  vi.stubGlobal('fetch', vi.fn(async (input: string) => {
    const url = new URL(input);
    calls.push(url);
    const { status, body } = listBody(url, world);
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  }));
});
afterEach(() => {
  client.clear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const band = () => screen.getByRole('group', { name: 'Event filters' });
const listCard = () => screen.getByTestId('event-list-card');
const follows = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
const rowOf = async (name: RegExp) => (await within(listCard()).findByRole('link', { name })).closest('tr') as HTMLElement;
const hrefOf = (link: HTMLElement) => new URL(link.getAttribute('href') ?? '', 'http://app');
const listRequests = () => calls.filter((url) => url.pathname.endsWith('/production-events') && url.searchParams.get('isOpen') !== 'true' && url.searchParams.get('limit') !== '100');
const tickUnit = async () => {
  const units = await screen.findByTestId('filter-units');
  fireEvent.click(within(units).getByRole('button', { name: 'Show all units' }));
  fireEvent.click(await screen.findByRole('option', { name: 'HDPE Extruder 1' }));
  return within(units).getByRole('button', { name: 'Show all units' });
};
const withUnit = (url: URL) => url.searchParams.getAll('unitIds').join(',').split(',').includes('u1');

describe('page 29: header and filter row (owner 13 Dec 2026)', () => {
  it('header: the section label over the title (owner 13 Dec); no Export CSV and no RCA trigger settings on the page', async () => {
    openHub();
    const title = await screen.findByRole('heading', { level: 1, name: 'Event Hub' });
    expect(title).not.toHaveClass('sr-only');
    expect(screen.getByText('Daily operations')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Export CSV/ })).toBeNull();
    expect(screen.queryByRole('link', { name: /RCA trigger settings/ })).toBeNull();
  });

  it('one row: search, units, kind, reason, coding, ongoing / ended, schedule, asset, the dates; no window select, no dropped filters', async () => {
    actAs('manager_approver');
    openHub();
    const row = band();
    expect(follows(row, await screen.findByRole('heading', { name: 'Window figures' }))).toBe(true);
    const parts = [
      within(row).getByRole('searchbox', { name: 'Search description or source id' }),
      within(row).getByRole('combobox', { name: 'Units' }),
      within(row).getByRole('button', { name: 'Kind: All kinds' }),
      within(row).getByRole('button', { name: 'Reason: All reasons' }),
      within(row).getByRole('button', { name: 'Coding: All coding states' }),
      within(row).getByRole('combobox', { name: 'Ongoing or ended' }),
      within(row).getByRole('button', { name: 'Schedule: All classes' }),
      within(row).getByRole('button', { name: 'Asset: All assets' }),
      within(row).getByTestId('event-from'),
      within(row).getByTestId('event-to'),
      within(row).getByRole('button', { name: 'Reset filters' }),
    ];
    expect(parts.slice(1).every((part, i) => follows(parts[i], part))).toBe(true);
    expect(within(row).getByRole('combobox', { name: 'Ongoing or ended' })).toHaveDisplayValue('Ongoing and ended');
    for (const gone of [/^Window$/, /^Custom range/, /More filters/, /^To code$/, /Export CSV/, /Severity/, /Origin/, /Investigation/, /Verification/, /Event family/]) {
      expect(within(row).queryByRole('button', { name: gone })).toBeNull();
      expect(within(row).queryByRole('combobox', { name: gone })).toBeNull();
    }
    expect(within(row).queryByRole('checkbox')).toBeNull();
    expect(within(row).queryByTestId('event-custom-clear')).toBeNull();
  });

  it('the header window: the last 30 days ending now (with the rolling look-ahead), never written to the address', async () => {
    openHub();
    await waitFor(() => expect(listRequests().length).toBeGreaterThan(0));
    const request = listRequests().at(-1) as URL;
    expect(request.searchParams.get('from')).toBe('2026-10-14T08:00:00.000Z');
    expect(request.searchParams.get('to')).toBe('2026-11-13T09:00:00.000Z');
    const stops = hrefOf(screen.getByTestId('quick-stats-downtime'));
    expect(stops.searchParams.has('window')).toBe(false);
    expect(stops.searchParams.has('from')).toBe(false);
  });

  it('a page range overrides it with "Custom range ×"; the chip puts the header window back', async () => {
    openHub('?from=2026-11-01T06:00:00.000Z&to=2026-11-02T06:00:00.000Z&window=Custom%20range');
    const chip = await within(band()).findByRole('button', { name: 'Custom range: clear it to use the header window' });
    await waitFor(() => expect(listRequests().some((url) => url.searchParams.get('from') === '2026-11-01T06:00:00.000Z')).toBe(true));
    fireEvent.click(chip);
    await waitFor(() => expect(listRequests().at(-1)?.searchParams.get('from')).toBe('2026-10-14T08:00:00.000Z'));
    expect(within(band()).queryByTestId('event-custom-clear')).toBeNull();
  });

  it('units: a unit ticked from "Show all units" and closed with Escape reaches the list request (P4 follow-up 1)', async () => {
    openHub();
    const toggle = await tickUnit();
    fireEvent.keyDown(toggle, { key: 'Escape' });
    await waitFor(() => expect(calls.some((url) => url.pathname.endsWith('/production-events') && withUnit(url))).toBe(true));
  });

  it('final wave 5a: a unit ticked and another filter chosen before the router shows the new address (a transition) both reach the list request', async () => {
    openHub();
    const toggle = await tickUnit();
    act(() => {
      fireEvent.keyDown(toggle, { key: 'Escape' });
      fireEvent.change(within(band()).getByRole('combobox', { name: 'Ongoing or ended' }), { target: { value: 'closed' } });
    });
    await waitFor(() => expect(within(band()).getByRole('combobox', { name: 'Ongoing or ended' })).toHaveValue('closed'));
    await waitFor(() => expect(calls.some((url) => url.pathname.endsWith('/production-events') && withUnit(url) && url.searchParams.get('isOpen') === 'false')).toBe(true));
  });

  it('final wave 5b: New event keeps the chosen unit when another filter is chosen right after it', async () => {
    actAs('manager_approver');
    openHub();
    const toggle = await tickUnit();
    act(() => {
      fireEvent.keyDown(toggle, { key: 'Escape' });
      fireEvent.change(within(band()).getByRole('combobox', { name: 'Ongoing or ended' }), { target: { value: 'closed' } });
    });
    await waitFor(() => expect(hrefOf(screen.getByRole('link', { name: /New event/ })).search).toBe('?unitId=u1'));
  });

  it('final review M5: Back pressed before a written address shows: the next change starts from the address Back shows', async () => {
    actAs('manager_approver');
    const Back = () => {
      const navigate = useNavigate();
      return <button type="button" onClick={() => navigate(-1)}>Back</button>;
    };
    render(
      <QueryClientProvider client={client}>
        <TooltipProvider>
          <MemoryRouter initialEntries={['/events?open=open', '/events?open=closed']} initialIndex={1}>
            <Back />
            <Routes>
              <Route path="/events" element={<EventHubPage />} />
            </Routes>
          </MemoryRouter>
        </TooltipProvider>
      </QueryClientProvider>,
    );
    const toggle = await tickUnit();
    act(() => {
      fireEvent.keyDown(toggle, { key: 'Escape' });
      fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    });
    const open = () => within(band()).getByRole('combobox', { name: 'Ongoing or ended' });
    await waitFor(() => expect(open()).toHaveValue('closed'));
    expect(hrefOf(screen.getByRole('link', { name: /New event/ })).search).toBe('');
    fireEvent.change(open(), { target: { value: 'any' } });
    await waitFor(() => expect(open()).toHaveValue('any'));
    // the unit written before Back stays undone
    expect(hrefOf(screen.getByRole('link', { name: /New event/ })).search).toBe('');
  });
});

describe('page 29: window figures and current stops', () => {
  it('window figures: Provisional badge, Total downtime as a KPI card, the "!" instead of a note, no "?"', async () => {
    openHub();
    const card = screen.getByTestId('quick-stats');
    const badge = within(card).getByText('Provisional').closest('[data-tone]') as HTMLElement;
    expect(badge).toHaveAttribute('data-tone', 'warning');
    // fix round 29.2: the app's one "Provisional" (page 13's FigureStatus): the pending glyph, never the warning triangle
    expect(badge).toBe(within(card).getByTestId('figure-status'));
    expect(badge.querySelector('svg.lucide-circle-dashed')).not.toBeNull();
    const downtime = screen.getByTestId('quick-stats-downtime');
    expect(within(downtime).getByText('Total downtime')).toBeInTheDocument();
    expect(within(downtime).getByTestId('kpi-card-value')).toHaveTextContent('7 d 16 h');
    expect(within(card).getByTestId('quick-stats-note')).toHaveAccessibleName('Total downtime is incomplete: only calculated periods are counted.');
    expect(within(card).queryAllByRole('status')).toHaveLength(0);
    expect(within(card).queryAllByRole('button', { name: /^About this card/ })).toHaveLength(0);
    expect(card).not.toHaveTextContent('Incomplete data');
  });

  it('figure drills: the whole card opens the window’s stops or the to-code list; no "Stops" or "List" links', async () => {
    openHub('?units=u1&reasons=r1&q=seal');
    const downtime = await screen.findByTestId('quick-stats-downtime');
    expect(downtime.tagName).toBe('A');
    const stops = hrefOf(downtime);
    expect(stops.searchParams.get('kinds')).toBe('downtime');
    expect(stops.searchParams.get('units')).toBe('u1');
    for (const key of ['reasons', 'coding', 'q', 'window']) expect(stops.searchParams.has(key)).toBe(false);
    await waitFor(() => expect(within(screen.getByTestId('quick-stats-production-loss')).getByTestId('kpi-card-value')).toHaveTextContent('6'));
    expect(within(screen.getByTestId('quick-stats-production-loss')).getByText('Production loss days to code')).toBeInTheDocument();
    expect(hrefOf(screen.getByTestId('quick-stats-production-loss')).searchParams.get('coding')).toBe('uncoded');
    expect(within(screen.getByTestId('quick-stats')).queryByRole('link', { name: /^(Stops|List)$/ })).toBeNull();
  });

  it('computed plant: a "Stops to code" card (Ask 3)', async () => {
    Object.assign(world, { declared: false, rows: COMPUTED_ROWS });
    openHub();
    const toCode = await screen.findByTestId('quick-stats-stops-to-code');
    expect(toCode).toHaveTextContent('Stops to code');
    expect(hrefOf(toCode).searchParams.get('kinds')).toBe('downtime');
  });

  it('current stops: a label beside the title that opens the running stops; read-only roles cannot act', async () => {
    Object.assign(world, { declared: false, rows: COMPUTED_ROWS, openStops: OPEN_STOPS });
    actAs('production_accountant');
    openHub();
    const label = await within(screen.getByTestId('quick-stats')).findByRole('button', { name: 'Current stops: 2 open' });
    const request = calls.find((url) => url.searchParams.get('isOpen') === 'true');
    expect(request?.searchParams.getAll('physicalTypes')).toEqual(['downtime']);
    expect(request?.searchParams.get('physicalStates')).toBe('open');
    expect(screen.queryByRole('heading', { name: 'Current stops' })).toBeNull();
    fireEvent.click(label);
    const cards = await screen.findAllByTestId('current-stop');
    expect(cards).toHaveLength(2);
    for (const card of cards) {
      expect(within(card).getByTestId('current-stop-elapsed')).toHaveTextContent('Ongoing');
      expect(card).toHaveTextContent('Since');
    }
    expect((within(cards[0]).getByText('Not coded').closest('[data-tone]') as HTMLElement).dataset.tone).toBe('warning');
    expect(screen.queryByTestId('current-stop-close')).toBeNull();
    expect(screen.queryByTestId('current-stop-code')).toBeNull();
  });

  it('current stops: "Current stops: none open" as a small label beside the Window figures title', async () => {
    openHub();
    const label = await within(screen.getByTestId('quick-stats')).findByText('Current stops: none open');
    expect(label).toHaveAttribute('data-testid', 'current-stops');
    expect(label.tagName).toBe('SPAN');
    expect(screen.queryByRole('heading', { name: 'Current stops' })).toBeNull();
  });
});

describe('page 29: the Events card', () => {
  it('events head: no "?" and no text; Code all matching and New event at the title’s size; Merge and Bulk code once ticked', async () => {
    actAs('Operator');
    openHub();
    const card = listCard();
    within(card).getByRole('heading', { level: 2, name: 'Events' });
    expect(within(card).queryByRole('button', { name: /^About this card/ })).toBeNull();
    expect(within(card).queryByRole('button', { name: 'Merge' })).toBeNull();
    expect(within(card).queryByRole('button', { name: 'Bulk code' })).toBeNull();
    expect(within(card).queryByText('Tick events to merge or code them.')).toBeNull();
    const all = within(card).getByTestId('code-all-matching');
    const add = within(card).getByRole('link', { name: 'New event' });
    expect(follows(all, add)).toBe(true);
    expect(all).toHaveClass('h-7');
    expect(add).toHaveClass('h-7');
    const day = await rowOf(/^Open production loss on HDPE Extruder 1, starting 30 Oct 00:00$/i);
    fireEvent.click(within(day).getByRole('checkbox'));
    expect(within(card).getByTestId('selection-count')).toHaveTextContent('1 selected');
    expect(within(card).getByRole('button', { name: 'Bulk code' })).toBeEnabled();
    expect(within(card).queryByTestId('code-all-matching')).toBeNull();
    fireEvent.click(within(await rowOf(/starting 29 Oct 09:30$/)).getByRole('checkbox'));
    expect(within(card).getByRole('button', { name: 'Merge' })).toBeDisabled();
    expect(within(card).getByRole('button', { name: 'Merge' })).toHaveAccessibleDescription('A production loss day cannot be merged.');
  });

  it.each(['production_accountant', 'quality_approver'])('events head as %s: read only, no tick boxes, no New event', async (role) => {
    actAs(role);
    openHub();
    await rowOf(/starting 30 Oct 00:00$/);
    const card = listCard();
    expect(within(card).queryAllByRole('checkbox')).toHaveLength(0);
    expect(within(card).queryByRole('link', { name: 'New event' })).toBeNull();
    const badge = within(card).getByTestId('events-read-only-hint');
    expect(badge).toHaveTextContent(/^Read only$/);
    expect(badge.getAttribute('title')).toMatch(/operators, production engineers, reliability engineers and manager approvers/);
  });

  it('columns: like Latest loss events — no Source, no repeated unit; Kind, one declared column, Production day, the reason badge, no live chips', async () => {
    openHub();
    const day = await rowOf(/starting 30 Oct 00:00$/);
    const headers = within(listCard()).getAllByRole('columnheader').map((header) => header.textContent?.replace(/[↑↓↕]/g, '').trim());
    // one unit in the plant: the unit is the same on every row, so the column holds the asset alone
    expect(headers.slice(1)).toEqual(['Start', 'Duration', 'Asset', 'Kind', 'Class', 'Reason', 'Declared loss (t)', 'Planned (t)', 'Actual (t)', 'States']);
    expect(within(day).queryByTestId('event-origin')).toBeNull();
    expect(within(day).getByTestId('event-duration')).toHaveTextContent(/^Production day$/);
    expect(within(day).getByTestId('event-declared-shortfall')).toHaveTextContent(/^25$/);
    expect(within(day).getByTestId('event-declared-planned')).toHaveTextContent(/^240$/);
    expect(within(day).getByTestId('event-declared-actual')).toHaveTextContent(/^215$/);
    const stop = await rowOf(/starting 29 Oct 09:30$/);
    expect(within(stop).queryByTestId('event-declared-shortfall')).toBeNull();
    expect(within(stop).getByTestId('event-asset')).toHaveTextContent('Main drive and gearbox');
    for (const cell of within(listCard()).getAllByTestId('event-state-cell')) expect(cell).not.toHaveTextContent(/Ended|Coded/);
    const uncoded = await rowOf(/starting 29 Oct 08:00$/);
    expect((within(uncoded).getByText('Not coded').closest('[data-tone]') as HTMLElement).dataset.tone).toBe('warning');
    expect(within(uncoded).getByRole('button', { name: /^Code downtime on HDPE Extruder 1/i })).toBeInTheDocument();
  });

  it('columns: sara sees no Code; the production output row reads "No reason" and "Reviewed"', async () => {
    Object.assign(world, { declared: false, rows: COMPUTED_ROWS });
    actAs('production_accountant');
    openHub();
    const output = await rowOf(/^Open production output/i);
    expect(output).toHaveTextContent('No reason');
    expect(output).toHaveTextContent('Reviewed');
    expect(within(listCard()).queryByTestId('event-code')).toBeNull();
  });

  it('sort headers: the head band’s upper case on the Start and Duration buttons; the names keep their words (fix round 29.9)', async () => {
    openHub();
    await rowOf(/starting 30 Oct 00:00$/);
    expect(screen.getByTestId('sort-start')).toHaveClass('uppercase');
    expect(screen.getByTestId('sort-duration')).toHaveClass('uppercase');
    expect(screen.getByTestId('sort-start')).toHaveAccessibleName(/^Start, /);
  });

  it('below 1280 px: the states fold into the Kind cell and the declared parts wrap; no source (fix round 29.3, owner 13 Dec 2026)', async () => {
    screenWidth(1000);
    openHub();
    const day = await rowOf(/starting 30 Oct 00:00$/);
    const headers = within(listCard()).getAllByRole('columnheader').map((header) => header.textContent?.replace(/[↑↓↕]/g, '').trim());
    expect(headers.slice(1)).toEqual(['Start', 'Duration', 'Asset', 'Kind · states', 'Reason', 'Declared loss (t)']);
    const kind = within(day).getByTestId('event-kind');
    expect(kind).toHaveTextContent('Production loss');
    expect(within(kind).getByTestId('event-kind-detail')).toHaveTextContent(/^External$/);
    expect(within(kind).queryByTestId('event-origin')).toBeNull();
    expect(within(day).getByTestId('event-declared-shortfall')).toHaveTextContent(/^25$/);
    const planned = within(day).getByTestId('event-declared-planned');
    const actual = within(day).getByTestId('event-declared-actual');
    expect(planned).toHaveTextContent(/^Planned 240$/);
    expect(actual).toHaveTextContent(/^Actual 215$/);
    expect(planned).toHaveClass('block');
    expect(actual).toHaveClass('block');
    expect(day).not.toHaveTextContent('Planned 240 · Actual 215');
  });

  it('below 1280 px the table fits its card: the states fold under the Kind cell, one chip per line; the declared heading may wrap (fix round 2, 29.3)', async () => {
    screenWidth(1000);
    openHub();
    const stop = await rowOf(/starting 29 Oct 09:30$/);
    const kindCellOf = (row: HTMLElement) => within(row).getByTestId('event-kind').closest('td') as HTMLElement;
    const states = within(kindCellOf(stop)).getByTestId('event-state-cell');
    expect(within(states).getByTestId('event-accounting-state')).toHaveTextContent('Accounting: approved');
    expect(within(states).getByTestId('row-view-accounting')).toHaveAccessibleName('View accounting');
    expect(states).toHaveClass('flex-col');
    expect(states.className).not.toMatch(/min-w-\[10rem\]|max-w-\[18rem\]/);
    expect(within(stop).getAllByTestId('event-state-cell')).toHaveLength(1);
    const declaredHead = within(listCard()).getByRole('columnheader', { name: 'Declared loss (t)' });
    expect(declaredHead).toHaveClass('whitespace-normal');
    expect(declaredHead).not.toHaveClass('whitespace-nowrap');
  });

  it('from 1280 px: States is the last column, one declared line stays; View accounting is a clickable badge', async () => {
    screenWidth(1440);
    openHub();
    const day = await rowOf(/starting 30 Oct 00:00$/);
    expect(within(listCard()).getAllByRole('columnheader').map((header) => header.textContent?.replace(/[↑↓↕]/g, '').trim()).slice(1)).toEqual(['Start', 'Duration', 'Asset', 'Kind', 'Class', 'Reason', 'Declared loss (t)', 'Planned (t)', 'Actual (t)', 'States']);
    expect(within(day).getByTestId('event-state-cell')).toHaveClass('min-w-[10rem]');
    const accounting = within(day).getByTestId('row-view-accounting');
    expect(accounting.tagName).toBe('A');
    expect(accounting).toHaveClass('rounded-full');
    expect(accounting.querySelector('[data-exit-glyph]')).toBeNull();
    expect(within(day).queryByTestId('event-kind-detail')).toHaveTextContent(/^External$/);
    expect(within(day).getByTestId('event-declared-planned')).toHaveTextContent(/^240$/);
    expect(within(day).getByTestId('event-declared-actual')).toHaveTextContent(/^215$/);
  });

  it('phone rows: a tick box column and one stacked column', async () => {
    phone(true);
    openHub();
    const day = await rowOf(/starting 30 Oct 00:00$/);
    expect(within(day).getByRole('checkbox')).toBeInTheDocument();
    const stack = within(day).getByTestId('event-stacked');
    for (const text of ['30 Oct 00:00', 'Production day', 'Production loss · External', 'Declared loss 25 t · planned 240 · actual 215', 'View accounting']) expect(stack).toHaveTextContent(text);
    expect(stack).not.toHaveTextContent('MQTT');
  });
});

describe('page 29: empty, error and roles', () => {
  it('empty texts: no events in the window, or none matching the filters', async () => {
    world.rows = [];
    const { unmount } = openHub();
    expect(await within(listCard()).findByText('No events in this window.')).toBeInTheDocument();
    unmount();
    openHub('?q=seal');
    expect(await within(listCard()).findByText('No event matches the filters in this window.')).toBeInTheDocument();
  });

  it('To code with no rows keeps the To code texts; a failed list shows Retry, no empty text', async () => {
    world.rows = [];
    const { unmount } = openHub('?kinds=production_loss&coding=uncoded');
    expect(await within(listCard()).findByText('All production loss days in this window are coded.')).toBeInTheDocument();
    unmount();
    world.listFails = true;
    openHub();
    expect(await within(listCard()).findByRole('button', { name: /Retry/ })).toBeInTheDocument();
    expect(within(listCard()).queryByText(/No events/)).toBeNull();
  });

  // owner 13 Dec 2026: the RCA trigger settings live in Configuration › RCA library now, for every role
  it.each(['Operator', 'production_engineer', 'manager_approver', 'reliability_engineer'])('roles: %s writes; no RCA trigger link on the page', async (role) => {
    actAs(role);
    openHub();
    await rowOf(/starting 30 Oct 00:00$/);
    expect(within(listCard()).getByRole('link', { name: 'New event' })).toBeInTheDocument();
    expect(within(listCard()).getAllByRole('checkbox').length).toBeGreaterThan(0);
    expect(screen.queryByRole('link', { name: /RCA trigger/ })).toBeNull();
  });
});
