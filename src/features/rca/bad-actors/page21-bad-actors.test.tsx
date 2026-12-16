import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation, useNavigationType } from 'react-router-dom';
import type { BadActorItemView, BadActorReportView } from '@/api/v2/types/bad-actors';
import { actAs } from '@/test/acting-user';
import { errorBody, jsonResponse, stubV2Fetch, type V2Call } from '@/test/v2-fetch';
import { hdpeClockView } from '@/test/plant-clock-view';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
const plant = vi.hoisted(() => ({ selection: null as null | { unit?: { id: string } } }));
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: plant.selection }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'plant', loading: false }) }));

const chart = vi.hoisted(() => ({ parts: [] as Array<{ type: string; props: Record<string, unknown> }> }));
// jsdom has no layout: every chart part records its props, so the bars' data, fill and click can be read
vi.mock('recharts', () => {
  const part = (type: string) => (props: Record<string, unknown> & { children?: ReactNode }) => {
    chart.parts.push({ type, props });
    return <div data-part={type}>{props.children}</div>;
  };
  return { ResponsiveContainer: part('Container'), BarChart: part('Chart'), Bar: part('Bar'), XAxis: part('XAxis'), YAxis: part('YAxis'), Tooltip: part('Tooltip'), CartesianGrid: () => null };
});

const { BadActorPage } = await import('./bad-actor-page');

// the chart is a lazy chunk: load it once, so a cold transform does not eat a test's wait
beforeAll(async () => {
  await import('./bad-actor-bars');
}, 60_000);

/**
 * Page 21 fixture: the bad-actor review's two rows (a1 over the limit, p1 fired with a linked case), a third row below the
 * limit with an open recommendation and no case, a fourth with no rule. The window is Tehran midnights (1 Jan – 31 Mar 2027).
 */
const trigger = (patch: Partial<BadActorItemView['trigger']>): BadActorItemView['trigger'] => ({
  state: 'below', seconds: 0, thresholdSeconds: 28800, windowDays: 90, criticalAsset: false, firedAt: null, rcaId: null, outcome: null, ...patch,
});
const item = (patch: Partial<BadActorItemView>): BadActorItemView => ({
  rank: 1, key: 'k', assetId: 'k', assetCode: null, assetName: null, unitId: 'u1', failureMode: null, stops: 0, downtimeSeconds: '0', quantities: [], quantity: null, value: null, trigger: trigger({}), ...patch,
});

const ITEMS: BadActorItemView[] = [
  item({ rank: 1, key: 'a1', assetId: 'a1', assetCode: 'EXT-1', assetName: 'Extruder', stops: 10, downtimeSeconds: '9000', quantity: '100', value: { currency: 'USD', amount: '30000', status: 'valued' }, trigger: trigger({ state: 'over_threshold', seconds: 32400 }) }),
  item({ rank: 2, key: 'p1', assetId: 'p1', assetCode: 'P-101', assetName: 'Feed pump', stops: 2, downtimeSeconds: '19800', quantity: '60', value: { currency: 'USD', amount: null, status: 'unvalued' }, trigger: trigger({ state: 'fired', seconds: 19800, thresholdSeconds: 14400, criticalAsset: true, firedAt: '2027-03-21T13:00:00.000Z', rcaId: 'c9', outcome: 'recommended' }) }),
  item({ rank: 3, key: 'b3', assetId: 'b3', assetCode: 'BL-3', assetName: 'Conveying blower', stops: 4, downtimeSeconds: '7500', trigger: trigger({ state: 'below', seconds: 7500, outcome: 'recommended' }) }),
  item({ rank: 4, key: 's4', assetId: 's4', assetCode: 'SC-2', assetName: 'Screen changer', stops: 2, downtimeSeconds: '3120', quantity: '6', value: { currency: 'USD', amount: '900', status: 'mixed' }, trigger: trigger({ state: 'off', thresholdSeconds: null, windowDays: null }) }),
];

const REPORT: BadActorReportView = {
  month: '2027-03', calendar: 'gregorian', from: '2026-12-31T20:30:00.000Z', to: '2027-03-31T20:30:00.000Z', windowDays: 90, groupBy: 'asset', rankBy: 'quantity', limit: 5,
  view: 'economic_impact', viewSource: 'approved_snapshot', currency: 'USD', uom: 't', valuationStatus: 'approved', approvedPeriods: 3, periods: 3, uncoveredPeriods: 0,
  basis: 'Lost quantity and value: approved plan loss lines of approved periods starting in the window, attributed to the asset (and failure mode) of their cause stop',
  items: ITEMS,
};

const envelope = (data: BadActorReportView) => ({ data, calculationRunId: null, policyVersion: null, dataQuality: { missingCount: 0, provisionalCount: 0, notes: [] }, coverage: { from: data.from, to: data.to, ratio: 1 }, isProvisional: false, asOf: '2027-04-01T00:00:00Z', scope: { tenantId: 'tenant-a' } });

let report: BadActorReportView;
let reply: (call: V2Call) => Response | undefined;
let calls: V2Call[];
const address = { search: '', type: '' };

/** The address the router shows and how it got there (push or replace). */
function Probe() {
  address.search = useLocation().search;
  address.type = useNavigationType();
  return null;
}

function EventHub() {
  return <p data-testid="event-hub" data-search={useLocation().search}>Event Hub</p>;
}

const renderPage = (path = '/reliability/bad-actors?month=2027-03') =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Probe />
        <Routes>
          <Route path="/reliability/bad-actors" element={<BadActorPage />} />
          <Route path="/events" element={<EventHub />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );

const loaded = async () => {
  renderPage();
  return screen.findByTestId('bad-actor-report');
};
const card = () => screen.getByRole('region', { name: 'Top bad actors' });
const bodyRows = () => screen.getAllByRole('row').filter((row) => row.closest('tbody'));
const narrow = () => vi.stubGlobal('matchMedia', (query: string) => ({ matches: !query.includes('min-width'), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));

beforeEach(() => {
  chart.parts = [];
  actAs('SuperAdmin', 'u-1');
  plant.selection = null;
  report = REPORT;
  reply = (call) => (call.url.pathname.endsWith('/reports/bad-actors') ? jsonResponse(200, envelope(report)) : undefined);
  calls = stubV2Fetch((call) => reply(call), { plantClock: hdpeClockView() });
});
afterEach(() => vi.unstubAllGlobals());

describe('page 21: header choices and rank toggle (owner 14 Dec 2026; rulings 21.1, 21.2, S5)', () => {
  it('header: eyebrow "Reliability", the title, the month, "Group by" and "Top" top right named by their options; no band, no tab row', async () => {
    await loaded();
    const header = screen.getByRole('banner');
    expect(within(header).getByText('Reliability')).toBeInTheDocument();
    expect(within(header).getByRole('heading', { level: 1, name: 'Bad actors' })).toBeInTheDocument();
    const choices = within(header).getByRole('group', { name: 'Bad actor choices' });
    const month = within(choices).getByRole('combobox', { name: 'Review month' }) as HTMLSelectElement;
    const group = within(choices).getByRole('combobox', { name: 'Group by' }) as HTMLSelectElement;
    const top = within(choices).getByRole('combobox', { name: 'Top' }) as HTMLSelectElement;
    expect(month).toHaveValue('2027-03');
    expect(month.selectedOptions[0].textContent).toBe('March 2027');
    expect(within(choices).queryAllByRole('button')).toHaveLength(0);
    expect(Array.from(group.options).map((option) => option.textContent)).toEqual(['By asset', 'By asset and failure mode']);
    expect(Array.from(top.options).map((option) => option.textContent)).toEqual(['Top 5', 'Top 10', 'Top 20']);
    for (const label of Array.from(choices.querySelectorAll('label'))) expect(label).toHaveClass('sr-only');
    expect(screen.queryByTestId('reliability-band')).toBeNull();
    expect(screen.queryByRole('navigation', { name: 'Reliability analysis pages' })).toBeNull();
    fireEvent.change(group, { target: { value: 'failure_mode' } });
    await waitFor(() => expect(calls.some((call) => call.url.searchParams.get('groupBy') === 'failure_mode')).toBe(true));
  });

  it('filter race: the grouping and Top chosen before the router shows the first (a transition) both reach the request', async () => {
    await loaded();
    const choices = screen.getByTestId('bad-actor-filters');
    act(() => {
      fireEvent.change(within(choices).getByRole('combobox', { name: 'Group by' }), { target: { value: 'failure_mode' } });
      fireEvent.change(within(choices).getByRole('combobox', { name: 'Top' }), { target: { value: '10' } });
    });
    const both = (call: V2Call) => call.url.searchParams.get('groupBy') === 'failure_mode' && call.url.searchParams.get('limit') === '10';
    await waitFor(() => expect(calls.some(both)).toBe(true));
  });

  it('filter race review: Top 10 and back to Top 5 after a grouping, in one transition, asks for Top 5', async () => {
    await loaded();
    const choices = screen.getByTestId('bad-actor-filters');
    const top = within(choices).getByRole('combobox', { name: 'Top' });
    act(() => {
      fireEvent.change(within(choices).getByRole('combobox', { name: 'Group by' }), { target: { value: 'failure_mode' } });
      fireEvent.change(top, { target: { value: '10' } });
      fireEvent.change(top, { target: { value: '5' } });
    });
    const back = (call: V2Call) => call.url.searchParams.get('groupBy') === 'failure_mode' && call.url.searchParams.get('limit') === '5';
    await waitFor(() => expect(calls.some(back)).toBe(true));
  });

  it('the header unit drives the request (owner P03 D3); without one every unit the caller may read', async () => {
    const view = renderPage();
    await screen.findByTestId('bad-actor-report');
    expect(calls.find((call) => call.url.pathname.endsWith('/reports/bad-actors'))?.url.searchParams.has('unitIds')).toBe(false);
    view.unmount();
    plant.selection = { unit: { id: 'u-ext' } };
    await loaded();
    expect(calls.some((call) => call.url.pathname.endsWith('/reports/bad-actors') && call.url.searchParams.getAll('unitIds').join() === 'u-ext')).toBe(true);
  });

  it('without money (operator): no value ranking, no value column; a value ranking in the address asks by quantity', async () => {
    actAs('operator');
    renderPage('/reliability/bad-actors?month=2027-03&rankBy=value');
    await screen.findByTestId('bad-actor-report');
    const requests = calls.filter((call) => call.url.pathname.endsWith('/reports/bad-actors'));
    expect(requests.every((call) => call.url.searchParams.get('rankBy') === 'quantity')).toBe(true);
    const toggle = within(card()).getByRole('group', { name: 'Rank by' });
    expect(within(toggle).getAllByRole('radio').map((radio) => radio.textContent)).toEqual(['Approved lost quantity', 'Incidents']);
    expect(screen.queryByRole('columnheader', { name: 'Approved value (USD)' })).toBeNull();
    expect(screen.queryByTestId('bad-actor-value')).toBeNull();
  });

  it('rank toggle in the card head: "Incidents" asks for rankBy=stops; no "Rank by" select', async () => {
    await loaded();
    const toggle = within(card()).getByRole('group', { name: 'Rank by' });
    expect(within(toggle).getAllByRole('radio').map((radio) => radio.textContent)).toEqual(['Approved lost quantity', 'Approved value', 'Incidents']);
    expect(within(toggle).getByRole('radio', { name: 'Approved lost quantity' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.queryByRole('combobox', { name: 'Rank by' })).toBeNull();
    fireEvent.click(within(toggle).getByRole('radio', { name: 'Incidents' }));
    await waitFor(() => expect(calls.some((call) => call.url.searchParams.get('rankBy') === 'stops')).toBe(true));
  });
});

describe('page 21: one card, one "?", one "!" (owner P01 D4; rulings 21.3, 21.4, S14)', () => {
  it('heading for screen readers, one help button, no count pill, no ⓘ; the help holds the old ⓘ words', async () => {
    await loaded();
    expect(within(card()).getByRole('heading', { level: 2, name: 'Top bad actors' })).toHaveClass('sr-only');
    const helps = screen.getAllByRole('button', { name: /^About this card: / });
    expect(helps.map((button) => button.getAttribute('aria-label'))).toEqual(['About this card: Top bad actors']);
    expect(screen.queryByTestId('bad-actor-count')).toBeNull();
    expect(screen.queryByRole('button', { name: 'About Top bad actors' })).toBeNull();
    fireEvent.click(helps[0]);
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: 'About bad actors' })).toBeInTheDocument();
    expect(within(dialog).getByTestId('bad-actor-window')).toHaveTextContent('Rolling 90 days: 1 Jan – 31 Mar 2027 (both included).');
    expect(dialog).toHaveTextContent('Value basis: Economic impact (lost sales + incremental costs) (the view frozen when the periods were approved)');
    expect(within(dialog).getByTestId('bad-actor-basis')).toHaveTextContent('attributed to the asset (and failure mode) of their cause stop.');
  });

  it('periods left out: one "!" at the end of the card head, "Totals are incomplete: …" on its hover, no text row', async () => {
    report = { ...REPORT, valuationStatus: 'provisional', periods: 30, approvedPeriods: 10, uncoveredPeriods: 20 };
    await loaded();
    const glyph = screen.getByTestId('bad-actor-notices');
    expect(glyph.closest('[data-testid="card-head-end"]')).not.toBeNull();
    expect(glyph).toHaveAccessibleName('Totals are incomplete: 20 periods not included because no approved plan or declared target covers them.');
    expect(screen.queryByTestId('bad-actor-excluded')).toBeNull();
  });

  it('every period left out and no rows: the "!" and the empty text both show; approved periods only: no "!"', async () => {
    report = { ...REPORT, items: [], valuationStatus: 'provisional', periods: 30, approvedPeriods: 0, uncoveredPeriods: 30 };
    const view = renderPage();
    expect(await screen.findByText('No approved loss or stops in this window.')).toBeInTheDocument();
    expect(screen.getByTestId('bad-actor-notices').getAttribute('aria-label')).toContain('30 periods not included');
    view.unmount();
    report = REPORT;
    await loaded();
    expect(screen.queryByTestId('bad-actor-notices')).toBeNull();
  });
});

describe('page 21: the table (owner 14 Dec 2026 shared table; rulings S7, 21.5–21.7)', () => {
  it('headings carry the unit and the currency; code and name in their own cells; cells print bare figures and keep their hints', async () => {
    await loaded();
    // long headings sit on two lines (owner 16 Dec 2026): their one-line name is the accessible name
    expect(screen.getAllByRole('columnheader').map((th) => th.getAttribute('aria-label') ?? th.textContent)).toEqual([
      '#', 'Code', 'Asset', 'Approved lost quantity (t)', 'Approved value (USD)', 'Incidents', 'Unplanned downtime', 'Bad-actor trigger', 'Investigation', 'Investigate',
    ]);
    const value = screen.getAllByTestId('bad-actor-value')[0];
    expect(value.textContent?.startsWith('30,000')).toBe(true);
    expect(value).not.toHaveTextContent('USD');
    expect(value).not.toHaveTextContent(/exchange rate/);
    const firstRow = within(bodyRows()[0]).getAllByRole('cell');
    expect(firstRow[1].textContent).toBe('EXT-1');
    expect(firstRow[2].textContent).toBe('Extruder');
    expect(firstRow[3].textContent).toBe('100');
    expect(screen.getAllByTestId('bad-actor-value')[1]).toHaveTextContent('Not valued');
    expect(screen.getAllByTestId('bad-actor-value')[2]).toHaveTextContent('(partly valued)');
    expect(within(bodyRows()[2]).getByText('No approved value')).toBeInTheDocument();
  });

  it('asset: its name is the keyboard path to its unplanned stops of the window; the whole row opens them', async () => {
    await loaded();
    const asset = screen.getAllByTestId('bad-actor-asset')[0];
    expect(asset.textContent).toBe('Extruder');
    expect(asset.getAttribute('href')).toContain('assets=a1');
    expect(asset.getAttribute('href')).toContain('classes=unplanned');
    expect(asset).toHaveAccessibleName('EXT-1 · Extruder: open its unplanned stops of the review window');
    fireEvent.click(within(bodyRows()[0]).getAllByRole('cell')[4]);
    expect(await screen.findByTestId('event-hub')).toBeInTheDocument();
  });

  it('a click on the row’s investigation chip opens the investigation, not the stops', async () => {
    await loaded();
    fireEvent.click(within(bodyRows()[1]).getByTestId('event-rca-chip'));
    expect(screen.queryByTestId('event-hub')).toBeNull();
  });

  it('trigger: status badges from one tone map (warning, never red); the figure and when it fired on hover', async () => {
    const { container } = renderPage();
    await screen.findByTestId('bad-actor-report');
    const cells = screen.getAllByTestId('bad-actor-trigger');
    expect(cells.map((cell) => cell.dataset.state)).toEqual(['over_threshold', 'fired', 'below', 'off']);
    const badges = cells.map((cell) => cell.querySelector('[data-tone]') as HTMLElement);
    expect(badges.map((badge) => badge.textContent)).toEqual(['Over the limit', 'Triggered', 'Below the limit', 'Trigger off']);
    expect(badges.map((badge) => badge.dataset.tone)).toEqual(['warning', 'warning', 'neutral', 'neutral']);
    expect(badges.map((badge) => badge.querySelector('svg') !== null)).toEqual([true, true, false, false]);
    expect(container.querySelector('[class*="destructive"]')).toBeNull();
    expect(cells[1]).toHaveAttribute('title', '5 h 30 min of 4 h same-mode downtime (critical-asset limit) · Fired 21 Mar 16:30');
    expect(cells[1]).toHaveTextContent('5 h 30 min of 4 h same-mode downtime (critical-asset limit) · Fired 21 Mar 16:30');
    expect(cells[1]).not.toHaveTextContent('halved');
    expect(cells[3].textContent).toBe('Trigger off');
  });

  it('investigation: its own column; a linked case opens it; an open recommendation opens RCA analysis › Recommended; Start investigation a grey row button', async () => {
    await loaded();
    const rows = bodyRows();
    expect(within(rows[1]).getByTestId('event-rca-chip')).toHaveAttribute('href', '/rca/c9');
    expect(within(rows[1]).queryByTestId('start-rca')).toBeNull();
    const chip = within(rows[2]).getByRole('link', { name: 'Investigation recommended: open the recommendations' });
    expect(chip).toHaveAttribute('href', '/rca?tab=recommended');
    const cell = chip.closest('td') as HTMLElement;
    expect(within(cell).queryByTestId('start-rca')).toBeNull();
    const start = within(rows[2]).getByTestId('start-rca');
    expect(start).toHaveClass('h-6', 'bg-surface-raised');
    expect(start.getAttribute('href')).toMatch(/^\/rca\/new\?/);
    expect(within(rows[0]).getAllByRole('cell')[8]).toHaveTextContent('—');
  });

  it('roles: Start investigation for investigation writers only; the recommendation link for every reader', async () => {
    actAs('production_accountant');
    const view = renderPage();
    await screen.findByTestId('bad-actor-report');
    expect(screen.queryByTestId('start-rca')).toBeNull();
    expect(screen.queryByRole('columnheader', { name: 'Investigate' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Investigation recommended: open the recommendations' })).toBeInTheDocument();
    view.unmount();
    actAs('reliability_engineer');
    await loaded();
    expect(screen.getAllByTestId('start-rca')).toHaveLength(3);
  });
});

describe('page 21: phones, foot strip and states (rulings 21.13–21.15, S13)', () => {
  it('below 640 px each row is one stacked cell, every fact kept, the investigation last', async () => {
    narrow();
    renderPage();
    const rows = await screen.findAllByTestId('bad-actor-stacked');
    expect(rows).toHaveLength(4);
    const first = rows[0];
    for (const words of ['#1', 'EXT-1 · Extruder', 'Approved 100 t · 30,000 USD', '10 incidents', '2 h 30 min unplanned', 'Over the limit']) expect(first).toHaveTextContent(words);
    const lines = Array.from(first.children);
    expect(within(lines[lines.length - 1] as HTMLElement).getByTestId('start-rca')).toBeInTheDocument();
    expect(rows[2]).toHaveTextContent('No approved loss');
  });

  it('no foot strip: the window once in the short form in the card head, no "Next" link (owner 9 Dec 2026)', async () => {
    await loaded();
    expect(screen.queryByTestId('reliability-foot-strip')).toBeNull();
    expect(screen.queryByRole('link', { name: /^Next: / })).toBeNull();
    const window = screen.getByTestId('bad-actor-review-window');
    expect(window).toHaveTextContent('Window 1 Jan – 31 Mar 2027');
    expect(within(card()).getByTestId('card-head')).toContainElement(window);
    expect(screen.getAllByText(/1 Jan – 31 Mar 2027/)).toHaveLength(1);
  });

  it('error: the message and Retry, never the empty text', async () => {
    reply = (call) => (call.url.pathname.endsWith('/reports/bad-actors') ? jsonResponse(500, errorBody('INTERNAL', 'boom')) : undefined);
    renderPage();
    expect(await screen.findByRole('button', { name: 'Retry' })).toBeInTheDocument();
    expect(screen.queryByText('No approved loss or stops in this window.')).toBeNull();
  });

  it('loading: a skeleton with the header and its choices kept', async () => {
    reply = (call) => (call.url.pathname.endsWith('/reports/bad-actors') ? (new Promise<Response>(() => undefined) as unknown as Response) : undefined);
    renderPage();
    // the band appears once the plant clock has answered (the month it offers); the report stays loading
    expect(await screen.findByRole('group', { name: 'Bad actor choices' })).toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Bad actors' })).toBeInTheDocument();
  });
});

type BarPoint = { key: string; name: string; size: number };
const lastPart = (type: string) => chart.parts.filter((part) => part.type === type).at(-1)?.props as Record<string, unknown>;
const drawn = () => (lastPart('Chart').data as BarPoint[]).map((point) => [point.name, point.size]);
const reportRequests = () => calls.filter((call) => call.url.pathname.endsWith('/reports/bad-actors'));
/** The incidents ranking: the server's own order (by count), its rows answering `rankBy=stops`. */
const BY_STOPS: BadActorReportView = { ...REPORT, rankBy: 'stops', items: [ITEMS[0], ITEMS[2], ITEMS[1], ITEMS[3]].map((row, i) => ({ ...row, rank: i + 1 })) };
const answerByRank = (empty: BadActorReportView) => {
  reply = (call) => (call.url.pathname.endsWith('/reports/bad-actors') ? jsonResponse(200, envelope(call.url.searchParams.get('rankBy') === 'stops' ? BY_STOPS : empty)) : undefined);
};

describe('page 21: the top-N bars (owner 15 Dec 2026)', () => {
  it('above the table in the same card: the rows of the chosen ranking in the server order, the server figures, the loss red', async () => {
    answerByRank(REPORT);
    renderPage();
    const figure = await screen.findByTestId('bad-actor-chart');
    expect(card()).toContainElement(figure);
    expect(figure.compareDocumentPosition(screen.getByRole('table', { name: 'Bad actors' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(lastPart('Chart').layout).toBe('vertical');
    expect(lastPart('Bar').fill).toBe('hsl(var(--chart-danger))');
    expect(drawn()).toEqual([['Extruder', 100], ['Feed pump', 60], ['Conveying blower', 0], ['Screen changer', 6]]);
    expect(figure).toHaveAccessibleName("Bar chart of the 4 rows of the table by approved lost quantity, in the table's order; the table lists the assets with every figure.");
    fireEvent.click(within(within(card()).getByRole('group', { name: 'Rank by' })).getByRole('radio', { name: 'Incidents' }));
    await waitFor(() => expect(drawn()).toEqual([['Extruder', 10], ['Conveying blower', 4], ['Feed pump', 2], ['Screen changer', 2]]));
  });

  it('the value label reads as the table cell under the column heading; by value the bars are the approved value', async () => {
    const tooltip = () => {
      const formatter = lastPart('Tooltip').formatter as (value: unknown, name: string, entry: { payload?: BarPoint }) => [string, string];
      return (lastPart('Chart').data as BarPoint[]).map((point) => formatter(point.size, '', { payload: point }));
    };
    const view = renderPage();
    await screen.findByTestId('bad-actor-chart');
    expect(tooltip()).toEqual([['100', 'Approved lost quantity (t)'], ['60', 'Approved lost quantity (t)'], ['—', 'Approved lost quantity (t)'], ['6', 'Approved lost quantity (t)']]);
    view.unmount();
    report = { ...REPORT, rankBy: 'value' };
    renderPage('/reliability/bad-actors?month=2027-03&rankBy=value');
    await screen.findByTestId('bad-actor-chart');
    expect(drawn().map(([, size]) => size)).toEqual([30000, 0, 0, 900]);
    expect(tooltip().map(([text]) => text)).toEqual(['30,000', 'Not valued', 'No approved value', '900 (partly valued)']);
    expect(tooltip()[0][1]).toBe('Approved value (USD)');
  });

  it('asset + failure-mode view: each bar names the asset and its failure mode (none recorded: the asset alone)', async () => {
    report = { ...REPORT, groupBy: 'failure_mode', items: [{ ...ITEMS[0], failureMode: 'mode:seal leak' }, { ...ITEMS[1], failureMode: null }] };
    renderPage('/reliability/bad-actors?month=2027-03&groupBy=failure_mode');
    await screen.findByTestId('bad-actor-chart');
    expect(drawn().map(([name]) => name)).toEqual(['Extruder · Seal leak', 'Feed pump']);
  });

  it('a bar opens what its row opens: the asset’s unplanned stops of the review window', async () => {
    renderPage();
    await screen.findByTestId('bad-actor-chart');
    const href = screen.getAllByTestId('bad-actor-asset')[1].getAttribute('href') ?? '';
    const points = lastPart('Chart').data as BarPoint[];
    act(() => (lastPart('Bar').onClick as (point: { payload?: BarPoint }) => void)({ payload: points[1] }));
    expect(await screen.findByTestId('event-hub')).toHaveAttribute('data-search', href.slice('/events'.length));
  });

  it('no rows, or no row with a figure: no chart', async () => {
    report = { ...REPORT, rankBy: 'stops', items: [] };
    const view = renderPage('/reliability/bad-actors?month=2027-03&rankBy=stops');
    expect(await screen.findByText('No approved loss or stops in this window.')).toBeInTheDocument();
    expect(screen.queryByTestId('bad-actor-chart')).toBeNull();
    view.unmount();
    report = { ...REPORT, items: [ITEMS[2]] };
    renderPage('/reliability/bad-actors?month=2027-03&rankBy=quantity');
    await screen.findByTestId('bad-actor-report');
    expect(screen.getAllByTestId('bad-actor-asset')).toHaveLength(1);
    expect(screen.queryByTestId('bad-actor-chart')).toBeNull();
  });
});

describe('page 21: the default ranking falls back to Incidents (owner 15 Dec 2026)', () => {
  it('no ranking chosen and no approved lost quantity: ranked by Incidents, the address replaced, nothing said', async () => {
    answerByRank({ ...REPORT, items: [] });
    renderPage();
    await waitFor(() => expect(within(card()).getByRole('radio', { name: 'Incidents' })).toHaveAttribute('aria-checked', 'true'));
    expect(reportRequests().map((call) => call.url.searchParams.get('rankBy'))).toEqual(['quantity', 'stops']);
    expect(new URLSearchParams(address.search).get('rankBy')).toBe('stops');
    expect(address.type).toBe('REPLACE');
    await screen.findByTestId('bad-actor-chart');
    expect(drawn().map(([name]) => name)).toEqual(['Extruder', 'Conveying blower', 'Feed pump', 'Screen changer']);
    expect(screen.queryByText(/No approved loss/)).toBeNull();
  });

  it('a ranking chosen in the address is kept, even with no rows', async () => {
    answerByRank({ ...REPORT, items: [] });
    renderPage('/reliability/bad-actors?month=2027-03&rankBy=quantity');
    expect(await screen.findByText('No approved loss or stops in this window.')).toBeInTheDocument();
    expect(reportRequests().every((call) => call.url.searchParams.get('rankBy') === 'quantity')).toBe(true);
    expect(within(card()).getByRole('radio', { name: 'Approved lost quantity' })).toHaveAttribute('aria-checked', 'true');
    expect(new URLSearchParams(address.search).get('rankBy')).toBe('quantity');
  });

  it('rows by the default ranking: no fallback, the address keeps no ranking', async () => {
    await loaded();
    expect(reportRequests().every((call) => call.url.searchParams.get('rankBy') === 'quantity')).toBe(true);
    expect(new URLSearchParams(address.search).has('rankBy')).toBe(false);
  });
});
