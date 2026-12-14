import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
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
    units: [{ id: 'u1', code: 'X1', name: 'HDPE Extruder 1', siteId: null }], unitName: (id: string) => (id === 'u2' ? 'EXT-Line2' : 'HDPE Extruder 1'), reasonName: (id: string) => id,
  }),
}));

const { DowntimeAnalysisPage } = await import('./downtime-page');

const world: ReliabilityWorld = { ...DEFAULT_WORLD };
let client: QueryClient;
let calls: URL[];

/** Where the page has navigated to (a row opens its unit's stops). */
function Where() {
  const location = useLocation();
  return <output data-testid="where">{`${location.pathname}${location.search}`}</output>;
}

const open = (more = '') =>
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/downtime/reliability?${WINDOW}${more}`]}>
        <Where />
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
/** The card with its figures: the KPI cards of one unit, or the table of several. */
const loaded = async () => {
  await screen.findAllByTestId(world.twoUnits ? 'reliability-row' : 'reliability-cards', {}, LONG);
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
const card = (id: string) => screen.getByTestId(`kpi-${id}-card`);
const valueOf = (id: string) => within(card(id)).getByTestId('kpi-card-value').textContent;
const hoverOf = (id: string) => within(card(id)).getByRole('tooltip').textContent;
const notices = () => screen.queryByTestId('reliability-notices');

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

  it('carried filters: a line of the one "!", never a note row; the read leaves them out', async () => {
    const view = open('&products=p1&micro=1');
    await loaded();
    expect(screen.queryByTestId('carried-filters-note')).toBeNull();
    expect(notices()).toHaveAccessibleName(
      expect.stringContaining('Not applied to these figures: the product choice and “Include micro-stops” carried from another page. They cover every failure and all run time of the units and window.'),
    );
    const read = reads()[0];
    expect(read.searchParams.has('productIds')).toBe(false);
    expect(read.searchParams.has('includeMicroStops')).toBe(false);
    view.unmount();
    open();
    await loaded();
    expect(notices()).not.toHaveAccessibleName(expect.stringContaining('Not applied'));
  });
});

describe('page 17: the card head (owner 13 Dec 2026: slim head, "?" formulas only, ONE "!")', () => {
  it('card heading for screen readers; the one unit named as the head label', async () => {
    open();
    const region = await loaded();
    expect(screen.getByRole('heading', { level: 2, name: 'Reliability by unit' })).toHaveClass('sr-only');
    expect(region).toContainElement(screen.getByTestId('reliability'));
    expect(within(region).getByTestId('reliability-unit')).toHaveTextContent(/^HDPE Extruder 1$/);
  });

  it('one status badge', async () => {
    let view = open();
    let region = await loaded();
    expect(within(region).getAllByTestId('figure-status')).toHaveLength(1);
    expect(within(region).getByTestId('figure-status')).toHaveTextContent(/^Provisional$/);
    expect(within(region).getByTestId('figure-status')).toHaveAttribute('data-tone', 'warning');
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
    region = await loaded();
    expect(within(region).getByTestId('figure-status')).toHaveTextContent(/^Approved$/);
    expect(within(region).getByTestId('figure-status')).toHaveAttribute('data-tone', 'success');
  });

  it('one help button with the formulas only', async () => {
    open();
    await loaded();
    const helps = screen.getAllByRole('button', { name: /^About this card: / });
    expect(helps.map((button) => button.getAttribute('aria-label'))).toEqual(['About this card: Reliability by unit']);
    const dialog = await openHelp();
    expect(within(dialog).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['Formulas']);
    for (const words of [FAILURE_DEFINITION, 'MTBF = Exposure ÷ Failures: HDPE Extruder 1 22 h 30 min ÷ 1 = 22 h 30 min', 'Mean active repair time (MTTR) =', 'Mean time to restore production =']) {
      expect(dialog).toHaveTextContent(words);
    }
    expect(dialog).not.toHaveTextContent(/What it shows|Data basis|Where the figures lead/);
  });

  it('one "!" whose hover lists each notice; no note rows', async () => {
    const view = open();
    await loaded();
    expect(screen.getAllByTestId('reliability-notices')).toHaveLength(1);
    expect(notices()).toHaveAccessibleName(
      [
        'Totals are incomplete: 98 % of periods calculated (1 period not calculated yet); units and days without a plan or calendar are on calendar basis in the Downtime summary.',
        '40 periods in this window: No approved plan or declared target covers this period.',
        'Data covers 5 % of the window.',
      ].join(' '),
    );
    expect(screen.queryByTestId('snapshot-incomplete')).toBeNull();
    expect(screen.queryByRole('link', { name: 'Plans' })).toBeNull();
    view.unmount();
    world.complete = true;
    client.clear();
    open();
    await loaded();
    expect(notices()).toBeNull();
  });
});

describe('page 17: one unit as KPI cards', () => {
  it('label, icon and the server value; meaning on hover; static cards', async () => {
    open();
    const region = await loaded();
    const cards = within(screen.getByTestId('reliability-cards')).getAllByTestId(/^kpi-.*-card$/);
    expect(cards.map((element) => element.getAttribute('aria-label'))).toEqual(['MTBF', 'Failures', 'Exposure', 'Mean active repair time (MTTR)', 'Mean time to restore production']);
    expect(['mtbf', 'failures', 'exposure', 'mttr', 'restore'].map(valueOf)).toEqual(['22 h 30 min', '1', '22 h 30 min', '30 min', '1 h']);
    expect(hoverOf('mtbf')).toBe('Mean time between failures: Exposure ÷ Failures');
    expect(hoverOf('failures')).toContain(FAILURE_DEFINITION);
    expect(within(region).queryAllByRole('link')).toHaveLength(0);
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('no failures: MTBF "—" with the reason on hover, Failures 0 and the exposure beside it; never ∞', async () => {
    world.noFailure = true;
    open();
    await loaded();
    expect(valueOf('mtbf')).toBe('—');
    expect(hoverOf('mtbf')).toMatch(/^Not available: No failures in the window\. /);
    expect(valueOf('failures')).toBe('0');
    expect(valueOf('exposure')).toBe('22 h 30 min');
    expect(hoverOf('mttr')).toMatch(/^Not available: No repair evidence\. /);
    expect(hoverOf('restore')).toMatch(/^Not available: No restored failures in the window\. /);
    expect(notices()).toHaveAccessibleName(expect.stringContaining(MTTR_NOTE));
    expect(document.body.textContent).not.toContain('∞');
  });
});

describe('page 17: several units as the global table', () => {
  beforeEach(() => {
    world.twoUnits = true;
  });

  it('columns in order, values right-aligned, one font weight, no unit label in the head', async () => {
    open();
    await loaded();
    const headers = within(table()).getAllByRole('columnheader').map((cell) => cell.getAttribute('aria-label') ?? cell.textContent);
    expect(headers).toEqual(['Unit', 'MTBF', 'Failures', 'Exposure', 'Mean active repair time (MTTR)', 'Mean time to restore production']);
    const [unit, ...values] = unitCells();
    expect(values).toHaveLength(5);
    for (const cell of values) expect(cell).toHaveClass('text-right', 'tabular-nums');
    expect(unit).toHaveClass('whitespace-nowrap');
    expect(unit.innerHTML).not.toMatch(/font-(semibold|medium|bold)/);
    expect(screen.getAllByTestId('reliability-row').map((row) => row.getAttribute('data-unit-id'))).toEqual(['u1', 'u2']);
    expect(screen.queryByTestId('reliability-unit')).toBeNull();
    expect(screen.getAllByTestId('mtbf').map((cell) => cell.textContent)).toEqual(['22 h 30 min', 'No failures in the window']);
    expect(table().querySelector('tfoot')).toBeNull();
    expect(within(table()).queryAllByRole('link')).toHaveLength(0);
  });

  it('the whole row opens that unit’s stops (Stops › Stop records, same window)', async () => {
    open();
    await loaded();
    const row = screen.getAllByTestId('reliability-row')[1].closest('tr') as HTMLElement;
    expect(row).toHaveClass('cursor-pointer');
    expect(row).toHaveTextContent('Stop records of EXT-Line2');
    fireEvent.click(row);
    // the route change is a transition (the Stops page loads lazily): wait for it
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent(/^\/downtime\/stops\?/), LONG);
    const where = new URL(screen.getByTestId('where').textContent ?? '', 'http://x');
    expect(where.pathname).toBe('/downtime/stops');
    expect(where.searchParams.get('units')).toBe('u2');
    expect(where.searchParams.get('from')).toBe(FROM);
  });

  it('phones: below 640 px each unit is stacked lines, every fact kept', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: !query.includes('min-width'), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
    open();
    await loaded();
    expect(within(table()).getAllByRole('columnheader').map((th) => th.textContent)).toEqual(['Unit']);
    const stacked = screen.getAllByTestId('reliability-stacked')[0];
    expect(within(stacked).getByTestId('reliability-row')).toHaveTextContent('HDPE Extruder 1');
    for (const words of ['MTBF 22 h 30 min', 'Failures 1', 'Exposure 22 h 30 min', 'Mean active repair time (MTTR) 30 min', 'Mean time to restore production 1 h']) {
      expect(stacked).toHaveTextContent(words);
    }
  });
});

describe('page 17: the "By asset" table (owner 14 Dec 2026)', () => {
  const assetTable = () => screen.getByRole('table', { name: 'Reliability by asset' });

  it('no asset row from the server: the card says so, never a table of zeros', async () => {
    open();
    await loaded();
    const card = await screen.findByTestId('reliability-assets', {}, LONG);
    expect(card).toHaveTextContent('No asset figures for these dates');
    expect(screen.queryByRole('table', { name: 'Reliability by asset' })).toBeNull();
  });

  it('the server rows under the unit figures: asset, unit, failures, MTBF, MTTR, exposure; "—" with the reason on hover', async () => {
    world.assets = true;
    open();
    await screen.findAllByTestId('reliability-asset-row', {}, LONG);
    const headers = within(assetTable()).getAllByRole('columnheader').map((cell) => cell.getAttribute('aria-label') ?? cell.textContent);
    expect(headers).toEqual(['Asset', 'Unit', 'Failures', 'MTBF', 'Mean active repair time (MTTR)', 'Exposure']);
    const cells = (index: number) => [...((screen.getAllByTestId('reliability-asset-row')[index].closest('tr') as HTMLElement).querySelectorAll('td'))].map((cell) => cell.textContent);
    expect(screen.getAllByTestId('reliability-asset-row').map((cell) => cell.textContent)).toEqual(['Main motor', 'Gearbox']);
    expect(cells(0).slice(1)).toEqual(['HDPE Extruder 1', '1', '22 h 30 min', '30 min', '22 h 30 min']);
    expect(cells(1).slice(1)).toEqual(['HDPE Extruder 1', '0', '—', '—', '22 h 30 min']);
    expect(within(assetTable()).getAllByTitle('No failures in the window')).toHaveLength(1);
    expect(assetTable().querySelector('tfoot')).toBeNull();
    expect(order([screen.getByTestId('reliability-cards'), assetTable()])).toBe(true);
  });

  it('the whole row opens that asset’s stops in the Event Hub with the same units and window', async () => {
    world.assets = true;
    open();
    await screen.findAllByTestId('reliability-asset-row', {}, LONG);
    const row = screen.getAllByTestId('reliability-asset-row')[1].closest('tr') as HTMLElement;
    expect(row).toHaveClass('cursor-pointer');
    fireEvent.click(row);
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent(/^\/events\?/), LONG);
    const where = new URL(screen.getByTestId('where').textContent ?? '', 'http://x');
    expect([where.searchParams.get('kinds'), where.searchParams.get('assets')]).toEqual(['downtime', 'a-gear']);
    expect(where.searchParams.get('from')).toBe(FROM);
  });
});

describe('page 17: states, foot strip, roles and the request (rulings 11, 15, 21, 23, 24)', () => {
  it('nothing calculated', async () => {
    Object.assign(world, { ratio: 0, noRows: true });
    const view = open();
    expect(await screen.findByTestId('card-empty', {}, LONG)).toHaveTextContent(/^No calculated period in this window\.$/);
    // absence is not health: no Provisional or Approved badge over a window with nothing calculated (as page 13)
    expect(screen.queryByTestId('figure-status')).toBeNull();
    expect(notices()).toBeNull();
    view.unmount();
    Object.assign(world, { ratio: 0.5, noRows: true });
    client.clear();
    open();
    expect(await screen.findByTestId('card-empty', {}, LONG)).toHaveTextContent(/^No data for these dates$/);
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

  it('roles: the same figures and the same head for every role, no action', async () => {
    const otherButtons = () => {
      const band = screen.getByRole('group', { name: 'Downtime scope' });
      return screen.getAllByRole('button').filter((button) => !band.contains(button)).map((button) => button.getAttribute('data-testid') ?? button.getAttribute('aria-label'));
    };
    for (const role of ['operator', 'production_accountant', 'reliability_engineer']) {
      actAs(role);
      const view = open();
      await loaded();
      expect(valueOf('mtbf')).toBe('22 h 30 min');
      expect(otherButtons()).toEqual(['About this card: Reliability by unit', 'reliability-notices']);
      view.unmount();
      client.clear();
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
