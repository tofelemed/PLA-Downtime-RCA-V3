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

const band = () => screen.getByRole('group', { name: 'Event Hub scope' });
const listCard = () => screen.getByTestId('event-list-card');
const follows = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
const rowOf = async (name: RegExp) => (await within(listCard()).findByRole('link', { name })).closest('tr') as HTMLElement;
const hrefOf = (link: HTMLElement) => new URL(link.getAttribute('href') ?? '', 'http://app');

describe('page 29: header and band', () => {
  it('header: eyebrow and title only', async () => {
    openHub();
    const header = (await screen.findByRole('heading', { level: 1, name: 'Event Hub' })).closest('header') as HTMLElement;
    expect(within(header).getByText('Daily operations')).toBeInTheDocument();
    expect(within(header).queryByRole('link', { name: /New event/ })).toBeNull();
    expect(within(header).queryByRole('button', { name: /Export CSV/ })).toBeNull();
  });

  it('band: line 1 the scope with its far end, line 2 the filters, no visible labels', async () => {
    actAs('manager_approver');
    openHub();
    expect(follows(band(), await screen.findByRole('heading', { name: 'Window figures' }))).toBe(true);
    expect(within(band()).getByRole('combobox', { name: 'Units' })).toHaveAttribute('placeholder', 'All units');
    const window = within(band()).getByRole('combobox', { name: 'Window' });
    expect(window.closest('label')).toBeNull();
    expect(within(band()).getByRole('button', { name: 'Custom range…' })).toBeInTheDocument();
    expect(within(band()).getByRole('button', { name: /Export CSV/ })).toBeInTheDocument();
    expect(within(band()).getByRole('link', { name: 'RCA trigger settings' }).querySelector('[data-exit-glyph]')).not.toBeNull();
    const filters = within(band()).getByRole('group', { name: 'Filters' });
    for (const name of [/^Kind: All kinds$/, /^Reason: All reasons$/, /^More filters$/, /^To code$/, /^Reset filters$/]) expect(within(filters).getByRole('button', { name })).toBeInTheDocument();
    expect(within(filters).getByRole('combobox', { name: 'Ongoing or ended' })).toHaveDisplayValue('Ongoing and ended');
    expect(within(filters).getByRole('searchbox', { name: 'Search description or source id' })).toBeInTheDocument();
    expect(document.querySelectorAll('label[for="event-window"], label[for="filter-open"]')).toHaveLength(0);
  });

  it('window hint: the select’s description on a day-grain plant, no toggletip', async () => {
    openHub('?units=u1');
    const window = await within(band()).findByRole('combobox', { name: 'Window' });
    expect(window).toHaveAccessibleDescription(/windows shorter than a day are not offered/);
    expect(screen.queryByRole('button', { name: 'About Window' })).toBeNull();
  });

  it('units: a unit ticked from "Show all units" and closed with Escape reaches the list request (P4 follow-up 1)', async () => {
    openHub();
    const units = await screen.findByTestId('filter-units');
    fireEvent.click(within(units).getByRole('button', { name: 'Show all units' }));
    fireEvent.click(await screen.findByRole('option', { name: 'HDPE Extruder 1' }));
    fireEvent.keyDown(within(units).getByRole('button', { name: 'Show all units' }), { key: 'Escape' });
    const listed = (url: URL) => url.pathname.endsWith('/production-events') && url.searchParams.getAll('unitIds').join(',').split(',').includes('u1');
    await waitFor(() => expect(calls.some(listed)).toBe(true));
  });

  it('final wave 5a: a unit ticked and the window chosen before the router shows the new address (a transition) both reach the list request', async () => {
    openHub();
    const units = await screen.findByTestId('filter-units');
    fireEvent.click(within(units).getByRole('button', { name: 'Show all units' }));
    fireEvent.click(await screen.findByRole('option', { name: 'HDPE Extruder 1' }));
    act(() => {
      fireEvent.keyDown(within(units).getByRole('button', { name: 'Show all units' }), { key: 'Escape' });
      fireEvent.change(within(band()).getByRole('combobox', { name: 'Window' }), { target: { value: 'preset:7d' } });
    });
    await waitFor(() => expect(within(band()).getByRole('combobox', { name: 'Window' })).toHaveValue('preset:7d'));
    const listed = (url: URL) => url.pathname.endsWith('/production-events') && url.searchParams.getAll('unitIds').join(',').split(',').includes('u1');
    await waitFor(() => expect(calls.some(listed)).toBe(true));
  });

  it('final wave 5b: New event keeps the chosen unit when the window is chosen right after it', async () => {
    actAs('manager_approver');
    openHub();
    const units = await screen.findByTestId('filter-units');
    fireEvent.click(within(units).getByRole('button', { name: 'Show all units' }));
    fireEvent.click(await screen.findByRole('option', { name: 'HDPE Extruder 1' }));
    act(() => {
      fireEvent.keyDown(within(units).getByRole('button', { name: 'Show all units' }), { key: 'Escape' });
      fireEvent.change(within(band()).getByRole('combobox', { name: 'Window' }), { target: { value: 'preset:7d' } });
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
          <MemoryRouter initialEntries={['/events?window=7d', '/events?window=30d']} initialIndex={1}>
            <Back />
            <Routes>
              <Route path="/events" element={<EventHubPage />} />
            </Routes>
          </MemoryRouter>
        </TooltipProvider>
      </QueryClientProvider>,
    );
    const units = await screen.findByTestId('filter-units');
    fireEvent.click(within(units).getByRole('button', { name: 'Show all units' }));
    fireEvent.click(await screen.findByRole('option', { name: 'HDPE Extruder 1' }));
    act(() => {
      fireEvent.keyDown(within(units).getByRole('button', { name: 'Show all units' }), { key: 'Escape' });
      fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    });
    await waitFor(() => expect(within(band()).getByRole('combobox', { name: 'Window' })).toHaveValue('preset:30d'));
    expect(hrefOf(screen.getByRole('link', { name: /New event/ })).search).toBe('');
    fireEvent.change(within(band()).getByRole('combobox', { name: 'Window' }), { target: { value: 'preset:7d' } });
    await waitFor(() => expect(within(band()).getByRole('combobox', { name: 'Window' })).toHaveValue('preset:7d'));
    // the unit written before Back stays undone
    expect(hrefOf(screen.getByRole('link', { name: /New event/ })).search).toBe('');
  });

  it('phone band: one summary button; To code adds its words', async () => {
    phone(true);
    openHub();
    const summary = await within(band()).findByRole('button', { name: 'Event Hub scope: All units · Last 30 days' });
    expect(summary).toBe(screen.getByTestId('band-summary'));
    fireEvent.click(summary);
    fireEvent.click(await screen.findByRole('button', { name: 'To code' }));
    await waitFor(() => expect(screen.getByTestId('band-summary')).toHaveAccessibleName('Event Hub scope: All units · Last 30 days · Production loss · Not coded'));
  });
});

describe('page 29: window figures and current stops', () => {
  it('window figures: Provisional badge, Total downtime, one note, one help', async () => {
    openHub();
    const card = screen.getByTestId('quick-stats');
    const badge = within(card).getByText('Provisional').closest('[data-tone]') as HTMLElement;
    expect(badge).toHaveAttribute('data-tone', 'warning');
    // fix round 29.2: the app's one "Provisional" (page 13's FigureStatus): the pending glyph, never the warning triangle
    expect(badge).toBe(within(card).getByTestId('figure-status'));
    expect(badge.querySelector('svg.lucide-circle-dashed')).not.toBeNull();
    expect(badge.querySelector('svg.lucide-triangle-alert')).toBeNull();
    expect(within(screen.getByTestId('quick-stats-downtime')).getByText('Total downtime')).toBeInTheDocument();
    expect(screen.getByTestId('quick-stats-downtime')).toHaveTextContent('7 d 16 h');
    expect(within(card).getAllByRole('status')).toHaveLength(1);
    expect(within(card).getByRole('status')).toHaveTextContent('Total downtime is incomplete: only calculated periods are counted.');
    expect(within(card).getAllByRole('button', { name: /^About this card/ })).toHaveLength(1);
    expect(within(card).getByRole('button', { name: 'About this card: Window figures' })).toBeInTheDocument();
    expect(card).not.toHaveTextContent('Incomplete data');
  });

  it('figure drills: the window’s stops; the to-code list per plant basis', async () => {
    openHub('?units=u1&reasons=r1&q=seal');
    const stops = hrefOf(await screen.findByRole('link', { name: 'List the stops of this window' }));
    expect(stops.searchParams.get('kinds')).toBe('downtime');
    expect(stops.searchParams.get('units')).toBe('u1');
    expect(stops.searchParams.get('window')).toBe('30d');
    for (const key of ['reasons', 'coding', 'q']) expect(stops.searchParams.has(key)).toBe(false);
    await waitFor(() => expect(screen.getByTestId('quick-stats-production-loss')).toHaveTextContent('6'));
    expect(within(screen.getByTestId('quick-stats-production-loss')).getByText('Production loss days to code')).toBeInTheDocument();
    expect(hrefOf(screen.getByRole('link', { name: 'List the production loss days to code' })).searchParams.get('coding')).toBe('uncoded');
  });

  it('computed plant: a "Stops to code" tile (Ask 3)', async () => {
    Object.assign(world, { declared: false, rows: COMPUTED_ROWS });
    openHub();
    expect(await screen.findByTestId('quick-stats-stops-to-code')).toHaveTextContent('Stops to code');
    expect(screen.getByRole('link', { name: 'List the stops to code' })).toBeInTheDocument();
  });

  it('current stops: stops only, framed card without a count, Ongoing and Not coded; read-only roles cannot act', async () => {
    Object.assign(world, { declared: false, rows: COMPUTED_ROWS, openStops: OPEN_STOPS });
    actAs('production_accountant');
    openHub();
    const cards = await screen.findAllByTestId('current-stop');
    const request = calls.find((url) => url.searchParams.get('isOpen') === 'true');
    expect(request?.searchParams.getAll('physicalTypes')).toEqual(['downtime']);
    expect(request?.searchParams.get('physicalStates')).toBe('open');
    expect(screen.getByRole('heading', { level: 2, name: 'Current stops' })).toBeInTheDocument();
    expect(screen.queryByText(/Current stops \(/)).toBeNull();
    for (const card of cards) {
      expect(within(card).getByTestId('current-stop-elapsed')).toHaveTextContent('Ongoing');
      expect(within(card).getByTestId('current-stop-elapsed').querySelector('svg')).not.toBeNull();
      expect(card).toHaveTextContent('Since');
    }
    expect((within(cards[0]).getByText('Not coded').closest('[data-tone]') as HTMLElement).dataset.tone).toBe('warning');
    expect(screen.queryByTestId('current-stop-close')).toBeNull();
    expect(screen.queryByTestId('current-stop-code')).toBeNull();
  });

  it('current stops: one quiet line when none is open', async () => {
    openHub();
    expect(await screen.findByText('Current stops: none open.')).toHaveAttribute('data-testid', 'current-stops');
    expect(screen.queryByRole('heading', { name: 'Current stops' })).toBeNull();
  });
});

describe('page 29: the Events card', () => {
  it('events head: the help after the title, then toolbar, its reason, New event; "n selected" once ticked', async () => {
    actAs('Operator');
    openHub();
    const card = listCard();
    const heading = within(card).getByRole('heading', { level: 2, name: 'Events' });
    const help = within(card).getByRole('button', { name: 'About this card: Events' });
    expect(heading.nextElementSibling).toBe(within(card).getByTestId('title-help'));
    expect(within(card).getByTestId('title-help')).toContainElement(help);
    const merge = within(card).getByRole('button', { name: 'Merge' });
    expect(merge).toBeDisabled();
    expect(within(card).getByRole('button', { name: 'Bulk code' })).toBeDisabled();
    const reason = within(card).getByTestId('selection-reason');
    expect(reason).toHaveTextContent('Tick events to merge or code them.');
    const parts = [help, merge, reason, within(card).getByTestId('code-all-matching'), within(card).getByRole('link', { name: 'New event' })];
    expect(parts.slice(1).every((part, i) => follows(parts[i], part))).toBe(true);
    expect(within(card).queryByTestId('selection-count')).toBeNull();
    const day = await rowOf(/^Open production loss on HDPE Extruder 1, starting 30 Oct 00:00$/i);
    fireEvent.click(within(day).getByRole('checkbox'));
    expect(within(card).getByTestId('selection-count')).toHaveTextContent('1 selected');
    fireEvent.click(within(await rowOf(/starting 29 Oct 09:30$/)).getByRole('checkbox'));
    expect(within(card).getByTestId('selection-reason')).toHaveTextContent('A production loss day cannot be merged.');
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

  it('columns: Kind, one declared column, Production day, the reason badge, no live chips', async () => {
    openHub();
    const day = await rowOf(/starting 30 Oct 00:00$/);
    const headers = within(listCard()).getAllByRole('columnheader').map((header) => header.textContent?.replace(/[↑↓↕]/g, '').trim());
    expect(headers.slice(1)).toEqual(['Start', 'Duration', 'Unit · asset', 'Kind', 'Reason', 'Declared loss (t)', 'States', 'Source']);
    expect(within(day).getByTestId('event-duration')).toHaveTextContent(/^Production day$/);
    expect(within(day).getByTestId('event-declared-shortfall')).toHaveTextContent(/^25$/);
    expect(day).toHaveTextContent('Planned 240 · Actual 215');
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

  it('below 1280 px: Source folds into the Kind cell and the declared parts wrap; nothing is removed (fix round 29.3)', async () => {
    screenWidth(1000);
    openHub();
    const day = await rowOf(/starting 30 Oct 00:00$/);
    const headers = within(listCard()).getAllByRole('columnheader').map((header) => header.textContent?.replace(/[↑↓↕]/g, '').trim());
    expect(headers.slice(1)).toEqual(['Start', 'Duration', 'Unit · asset', 'Kind · states', 'Reason', 'Declared loss (t)']);
    const kind = within(day).getByTestId('event-kind');
    expect(kind).toHaveTextContent('Production loss');
    expect(within(kind).getByTestId('event-kind-detail')).toHaveTextContent(/^External · MQTT$/);
    expect(within(kind).getByTestId('event-origin')).toHaveAttribute('title', 'From a connected source');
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
    expect(within(states).getByTestId('row-view-accounting')).toBeInTheDocument();
    expect(states).toHaveClass('flex-col');
    expect(states.className).not.toMatch(/min-w-\[10rem\]|max-w-\[18rem\]/);
    expect(within(stop).getAllByTestId('event-state-cell')).toHaveLength(1);
    const declaredHead = within(listCard()).getByRole('columnheader', { name: 'Declared loss (t)' });
    expect(declaredHead).toHaveClass('whitespace-normal');
    expect(declaredHead).not.toHaveClass('whitespace-nowrap');
  });

  it('from 1280 px: the Source column and one declared line stay', async () => {
    screenWidth(1440);
    openHub();
    const day = await rowOf(/starting 30 Oct 00:00$/);
    expect(within(listCard()).getAllByRole('columnheader').map((header) => header.textContent?.replace(/[↑↓↕]/g, '').trim()).slice(1)).toEqual(['Start', 'Duration', 'Unit · asset', 'Kind', 'Reason', 'Declared loss (t)', 'States', 'Source']);
    expect(within(day).getByTestId('event-state-cell')).toHaveClass('min-w-[10rem]');
    expect(within(listCard()).getAllByRole('columnheader').at(-1)).toHaveTextContent('Source');
    expect(within(day).queryByTestId('event-kind-detail')).toHaveTextContent(/^External$/);
    expect(day).toHaveTextContent('Planned 240 · Actual 215');
  });

  it('phone rows: a tick box column and one stacked column', async () => {
    phone(true);
    openHub();
    const day = await rowOf(/starting 30 Oct 00:00$/);
    expect(within(day).getByRole('checkbox')).toBeInTheDocument();
    const stack = within(day).getByTestId('event-stacked');
    for (const text of ['30 Oct 00:00', 'Production day', 'Production loss · External', 'Declared loss 25 t · planned 240 · actual 215', 'View accounting']) expect(stack).toHaveTextContent(text);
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

  // page 32 Ask 1 (owner D21): every role that reaches the Event Hub gets the link; the policy page is read-only for most
  it.each([
    ['Operator', true],
    ['production_engineer', true],
    ['manager_approver', true],
    ['reliability_engineer', true],
  ])('roles: %s writes; RCA trigger settings %s', async (role, settings) => {
    actAs(role);
    openHub();
    await rowOf(/starting 30 Oct 00:00$/);
    expect(within(listCard()).getByRole('link', { name: 'New event' })).toBeInTheDocument();
    expect(within(listCard()).getAllByRole('checkbox').length).toBeGreaterThan(0);
    expect(within(band()).queryByRole('link', { name: 'RCA trigger settings' }) !== null).toBe(settings);
  });
});
