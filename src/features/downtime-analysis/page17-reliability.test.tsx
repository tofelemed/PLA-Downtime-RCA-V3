import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { configureV2Session } from '@/api/v2/config';
import { DOWNTIME_PAGES } from '@/features/analysis-navigation/analysis-pages';
import { actAs } from '@/test/acting-user';
import { DEFAULT_WORLD, FAILURE_DEFINITION, FROM, MTTR_NOTE, responseOf, TO, WINDOW, type ReliabilityWorld } from './page17-test-fixtures';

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

const world: ReliabilityWorld = { ...DEFAULT_WORLD };
let client: QueryClient;
let calls: URL[];

const open = (more = '') =>
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/downtime/reliability?${WINDOW}${more}`]}>
        <Routes>
          {DOWNTIME_PAGES.map((page) => <Route key={page.path} path={page.path} element={<DowntimeAnalysisPage />} />)}
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

beforeEach(() => {
  Object.assign(world, DEFAULT_WORLD);
  calls = [];
  actAs('SuperAdmin');
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(TO) });
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  configureV2Session({ getAccessToken: () => 'a.b.c', getTenantId: () => 'tenant-a', refresh: async () => false, onSessionExpired: () => undefined });
  vi.stubGlobal('fetch', vi.fn(async (input: string) => {
    const url = new URL(input);
    calls.push(url);
    const { status, body } = responseOf(url, world);
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  }));
});
afterEach(() => {
  client.clear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const LONG = { timeout: 4000 };
const section = () => screen.getByRole('region', { name: 'Reliability by unit' });
const loaded = async () => {
  await screen.findAllByTestId('reliability-row', {}, LONG);
  return section();
};
const table = () => screen.getByRole('table', { name: 'Reliability by unit' });
const unitCells = () => [...((screen.getAllByTestId('reliability-row')[0].closest('tr') as HTMLElement).querySelectorAll('td'))];
const reads = () => calls.filter((url) => url.pathname.includes('/reports/'));
const order = (nodes: Element[]) => nodes.slice(1).every((node, i) => nodes[i].compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING);
const openHelp = async () => {
  fireEvent.click(await screen.findByRole('button', { name: 'About this card: Reliability by unit' }, LONG));
  return screen.findByRole('dialog', { name: 'About reliability by unit' });
};

describe('page 17: header, band and carried filters (rulings 1–3)', () => {
  it('header is the eyebrow and the title, the filters in a row under it (owner 13 Dec 2026)', async () => {
    open();
    const h1 = await screen.findByRole('heading', { level: 1 });
    expect(h1).toHaveTextContent(/^Reliability \(MTBF\/MTTR\)$/);
    const header = h1.closest('header') as HTMLElement;
    expect(header).toHaveTextContent(/^Downtime analysis/);
    expect(within(header).queryByRole('group', { name: 'Downtime scope' })).toBeNull();
    expect(await screen.findByRole('group', { name: 'Downtime scope' })).toBeInTheDocument();
    expect(within(header).queryByTestId('figure-status')).toBeNull();
  });

  it('band for this page', async () => {
    open();
    const band = await screen.findByRole('group', { name: 'Downtime scope' });
    // the window is the header's (owner 13 Dec 2026, round 3): no window select or dates in the band
    for (const gone of ['Window', 'From', 'To']) expect(within(band).queryByLabelText(gone)).toBeNull();
    const scope = [within(band).getByRole('combobox', { name: 'Units' }), within(band).getByLabelText('Revision')];
    expect(order(scope)).toBe(true);
    for (const name of ['Products', 'Shifts', 'Crews']) expect(within(band).queryByRole('combobox', { name })).toBeNull();
    expect(within(band).queryByLabelText('Schedule class')).toBeNull();
    expect(within(band).queryByRole('checkbox', { name: 'Include micro-stops' })).toBeNull();
    expect(screen.queryByTestId('downtime-export')).toBeNull();
  });

  it('carried filters said once', async () => {
    const view = open('&products=p1&micro=1');
    await loaded();
    const notes = screen.getAllByTestId('carried-filters-note');
    expect(notes).toHaveLength(1);
    expect(notes[0]).toHaveTextContent(/^Not applied to these figures: the product choice and “Include micro-stops” carried from another page\. They cover every failure and all run time of the units and window\.$/);
    const read = reads()[0];
    expect(read.searchParams.has('productIds')).toBe(false);
    expect(read.searchParams.has('includeMicroStops')).toBe(false);
    view.unmount();
    open();
    await loaded();
    expect(screen.queryByTestId('carried-filters-note')).toBeNull();
  });
});

describe('page 17: the card head (rulings 4–6, 16–18, 22)', () => {
  it('card heading for screen readers', async () => {
    open();
    const card = await loaded();
    expect(screen.getByRole('heading', { level: 2, name: 'Reliability by unit' })).toHaveClass('sr-only');
    expect(card).toContainElement(screen.getByTestId('reliability'));
    expect(screen.queryByRole('heading', { name: 'Reliability' })).toBeNull();
  });

  it('one status badge', async () => {
    let view = open();
    let card = await loaded();
    expect(within(card).getAllByTestId('figure-status')).toHaveLength(1);
    expect(within(card).getByTestId('figure-status')).toHaveTextContent(/^Provisional$/);
    expect(within(card).getByTestId('figure-status')).toHaveAttribute('data-tone', 'warning');
    expect(screen.getAllByTestId('figure-status')).toHaveLength(1);
    expect(screen.queryByRole('button', { name: /^About (Provisional|Approved) figures/ })).toBeNull();
    view.unmount();
    world.provisional = false;
    client.clear();
    view = open('&approved=1');
    await loaded();
    expect(screen.queryByTestId('figure-status')).toBeNull();
    view.unmount();
    client.clear();
    open();
    card = await loaded();
    expect(within(card).getByTestId('figure-status')).toHaveTextContent(/^Approved$/);
    expect(within(card).getByTestId('figure-status')).toHaveAttribute('data-tone', 'success');
  });

  it('one help button', async () => {
    open();
    await loaded();
    const helps = screen.getAllByRole('button', { name: /^About this card: / });
    expect(helps.map((button) => button.getAttribute('aria-label'))).toEqual(['About this card: Reliability by unit']);
    for (const name of ['About Reliability', 'About MTBF', 'About Mean active repair time (MTTR)', 'About Mean time to restore production', 'About Data coverage']) {
      expect(screen.queryByRole('button', { name })).toBeNull();
    }
  });

  it('help parts and words', async () => {
    open();
    await loaded();
    const dialog = await openHelp();
    expect(within(dialog).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual([
      'What it shows', 'How the figures fit together', 'Figures', 'Where the figures lead', 'Micro-stops', 'When figures are missing', 'Data basis',
    ]);
    for (const words of [
      FAILURE_DEFINITION, 'Mean time between failures: operating time ÷ number of failures (SMRP 3.5.1)', 'Active repair from work orders', 'Full outage, failure to production resumed',
      'Time without state data is not counted as scheduled or available time, nor in MTBF.', MTTR_NOTE, 'HDPE Extruder 1 22 h 30 min ÷ 1 = 22 h 30 min', 'No list of failures yet',
    ]) {
      expect(dialog).toHaveTextContent(words);
    }
    const basis = within(dialog).getByRole('heading', { name: 'Data basis' }).nextElementSibling;
    expect(basis).toHaveTextContent(/^42 calculation runs · OEE policy v2 · 98 % of periods calculated · as of 10 Nov 12:53$/);
  });
});

describe('page 17: the note and the table (rulings 7–10, 14, 19)', () => {
  it('one note with its clauses', async () => {
    const view = open();
    const card = await loaded();
    const notes = within(card).getAllByTestId('snapshot-incomplete');
    expect(notes).toHaveLength(1);
    expect(notes[0]).toHaveTextContent('98 % of periods calculated (1 period not calculated yet)');
    expect(notes[0]).toHaveTextContent('calendar basis in the Downtime summary');
    expect(within(notes[0]).getByTestId('data-coverage-no-plan')).toHaveTextContent('40 periods in this window: No approved plan or declared target covers this period');
    expect(within(notes[0]).getByTestId('data-coverage')).toHaveTextContent('data covers 5 % of the window');
    expect(document.body.textContent).not.toMatch(/Incomplete data/);
    view.unmount();
    world.complete = true;
    client.clear();
    open();
    await loaded();
    expect(screen.queryByTestId('snapshot-incomplete')).toBeNull();
  });

  it('columns in order, values right-aligned', async () => {
    open();
    await loaded();
    const headers = within(table()).getAllByRole('columnheader').map((cell) => cell.getAttribute('aria-label') ?? cell.textContent);
    expect(headers).toEqual(['Unit', 'MTBF', 'Failures', 'Exposure', 'Mean active repair time (MTTR)', 'Mean time to restore production']);
    expect(screen.getByTestId('mttr-title')).toHaveTextContent(/^Mean active repair time \(MTTR\)$/);
    expect(screen.getByTestId('restore-title')).toHaveTextContent(/^Mean time to restore production$/);
    const [unit, ...values] = unitCells();
    expect(values).toHaveLength(5);
    for (const cell of values) expect(cell).toHaveClass('text-right', 'tabular-nums');
    expect(unit).toHaveClass('whitespace-nowrap');
    expect(unit).not.toHaveClass('text-right');
    expect(screen.getByTestId('reliability-row')).toHaveAttribute('data-unit-id', 'u1');
    expect(screen.getByRole('region', { name: 'Reliability by unit (scrolls sideways)' })).toContainElement(table());
  });

  it('exposure once', async () => {
    const view = open();
    await loaded();
    expect(screen.getByTestId('exposure')).toHaveTextContent(/^22 h 30 min$/);
    expect(screen.getByTestId('mtbf')).toHaveTextContent(/^22 h 30 min$/);
    view.unmount();
    world.noFailure = true;
    client.clear();
    open();
    await loaded();
    expect(screen.getByTestId('mtbf')).toHaveTextContent(/^No failures in the window$/);
    const cells = unitCells();
    expect(cells[2]).toHaveTextContent(/^0$/);
    expect(screen.getByTestId('exposure')).toHaveTextContent(/^22 h 30 min$/);
    expect(cells[4]).toHaveTextContent(/^No repair evidence$/);
    expect(cells[5]).toHaveTextContent(/^No restored failures in the window$/);
    expect(document.body.textContent).not.toContain('∞');
  });

  it('no drills, no total', async () => {
    open();
    await loaded();
    expect(within(table()).queryAllByRole('link')).toHaveLength(0);
    expect(table().querySelector('tfoot')).toBeNull();
    expect(screen.queryByTestId('start-rca')).toBeNull();
  });

  it('phones: below 640 px each unit is stacked lines, every fact kept', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: !query.includes('min-width'), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
    open();
    await loaded();
    expect(within(table()).getAllByRole('columnheader').map((th) => th.textContent)).toEqual(['Unit']);
    const stacked = screen.getByTestId('reliability-stacked');
    expect(within(stacked).getByTestId('reliability-row')).toHaveTextContent('HDPE Extruder 1');
    for (const words of ['MTBF 22 h 30 min', 'Failures 1', 'Exposure 22 h 30 min', 'Mean active repair time (MTTR) 30 min', 'Mean time to restore production 1 h']) {
      expect(stacked).toHaveTextContent(words);
    }
  });
});

describe('page 17: states, foot strip, roles and the request (rulings 11, 15, 21, 23, 24)', () => {
  it('nothing calculated', async () => {
    Object.assign(world, { ratio: 0, noRows: true });
    const view = open();
    expect(await screen.findByTestId('card-empty', {}, LONG)).toHaveTextContent(/^No calculated period in this window\.$/);
    // absence is not health: no Provisional or Approved badge over a window with nothing calculated (as page 13)
    expect(screen.queryByTestId('figure-status')).toBeNull();
    view.unmount();
    Object.assign(world, { ratio: 0.5, noRows: true });
    client.clear();
    open();
    expect(await screen.findByText('No data for these dates', {}, LONG)).toBeInTheDocument();
    expect(screen.queryByTestId('card-empty')).toBeNull();
  });

  it('a failed read shows the error and Retry, never the empty text', async () => {
    world.fails = true;
    open();
    expect(await within(await screen.findByTestId('reliability', {}, LONG)).findByRole('button', { name: 'Retry' }, LONG)).toBeInTheDocument();
    expect(screen.queryByTestId('card-empty')).toBeNull();
    expect(screen.queryByText('No data for these dates')).toBeNull();
  });

  it('no foot strip and no "Next" link (owner 9 Dec 2026)', async () => {
    open();
    await screen.findByTestId('reliability', {}, LONG);
    expect(screen.queryByTestId('downtime-foot-strip')).toBeNull();
    expect(screen.queryByRole('link', { name: /^Next:/ })).toBeNull();
  });

  it('roles', async () => {
    const otherButtons = () => {
      const band = screen.getByRole('group', { name: 'Downtime scope' });
      return screen.getAllByRole('button').filter((button) => !band.contains(button)).map((button) => button.getAttribute('aria-label') ?? button.textContent);
    };
    actAs('operator');
    let view = open();
    let card = await loaded();
    let note = within(card).getByTestId('snapshot-incomplete');
    expect(note).toHaveTextContent('No approved plan or declared target covers this period');
    expect(within(note).queryByRole('link', { name: 'Plans' })).toBeNull();
    expect(otherButtons()).toEqual(['About this card: Reliability by unit']);
    view.unmount();
    for (const role of ['production_accountant', 'reliability_engineer']) {
      actAs(role);
      view = open();
      card = await loaded();
      note = within(card).getByTestId('snapshot-incomplete');
      expect(within(note).getByRole('link', { name: 'Plans' })).toHaveAttribute('href', '/planning');
      expect(screen.getByTestId('mtbf')).toHaveTextContent('22 h 30 min');
      expect(otherButtons()).toEqual(['About this card: Reliability by unit']);
      view.unmount();
    }
  });

  it('one request', async () => {
    const view = open('&products=p1');
    await loaded();
    expect(reads()).toHaveLength(1);
    const [read] = reads();
    expect(read.pathname).toMatch(/\/reports\/reliability$/);
    expect([read.searchParams.get('unitIds'), read.searchParams.get('from'), read.searchParams.get('to')]).toEqual(['u1', FROM, TO]);
    expect(read.searchParams.has('approvedOnly')).toBe(false);
    expect(read.searchParams.has('productIds')).toBe(false);
    view.unmount();
    calls = [];
    open('&approved=1');
    await loaded();
    expect(reads()).toHaveLength(1);
    expect(reads()[0].searchParams.get('approvedOnly')).toBe('true');
  });
});
