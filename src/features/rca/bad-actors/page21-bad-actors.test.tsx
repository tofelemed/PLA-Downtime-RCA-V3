import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { BadActorItemView, BadActorReportView } from '@/api/v2/types/bad-actors';
import { actAs } from '@/test/acting-user';
import { errorBody, jsonResponse, stubV2Fetch, type V2Call } from '@/test/v2-fetch';
import { hdpeClockView } from '@/test/plant-clock-view';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'plant', loading: false }) }));

const { BadActorPage } = await import('./bad-actor-page');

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

const renderPage = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/reliability/bad-actors?month=2027-03']}>
        <BadActorPage />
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
  actAs('SuperAdmin', 'u-1');
  report = REPORT;
  reply = (call) => (call.url.pathname.endsWith('/reports/bad-actors') ? jsonResponse(200, envelope(report)) : undefined);
  calls = stubV2Fetch((call) => reply(call), { plantClock: hdpeClockView() });
});
afterEach(() => vi.unstubAllGlobals());

describe('page 21: band and rank toggle (rulings 21.1, 21.2, S3, S5)', () => {
  it('band (screenshot check F1): one line — the review month, "Group by" and "Top", named by their options', async () => {
    await loaded();
    const band = screen.getByRole('group', { name: 'Reliability scope' });
    expect(within(band).queryByRole('group', { name: 'Filters' })).toBeNull();
    expect(band.querySelector('[data-band-line]')).toBeNull();
    const month = within(band).getByRole('combobox', { name: 'Review month' });
    const group = within(band).getByRole('combobox', { name: 'Group by' }) as HTMLSelectElement;
    const top = within(band).getByRole('combobox', { name: 'Top' }) as HTMLSelectElement;
    // one band row: each field sits directly in the band's single wrapping row, in this order
    const fields = [month, group, top].map((control) => control.parentElement);
    for (const field of fields) expect(field?.parentElement).toBe(band);
    expect(Array.from(band.children).filter((child) => fields.includes(child as HTMLElement))).toEqual(fields);
    expect(band).toHaveClass('flex', 'flex-wrap');
    expect(month).toHaveValue('2027-03');
    expect(Array.from(group.options).map((option) => option.textContent)).toEqual(['By asset', 'By asset and failure mode']);
    expect(Array.from(top.options).map((option) => option.textContent)).toEqual(['Top 5', 'Top 10', 'Top 20']);
    for (const label of Array.from(band.querySelectorAll('label'))) expect(label).toHaveClass('sr-only');
    expect(screen.queryByTestId('bad-actor-controls')).toBeNull();
    fireEvent.change(group, { target: { value: 'failure_mode' } });
    await waitFor(() => expect(calls.some((call) => call.url.searchParams.get('groupBy') === 'failure_mode')).toBe(true));
  });

  it('filter race: the grouping and Top chosen before the router shows the first (a transition) both reach the request', async () => {
    await loaded();
    const band = screen.getByTestId('reliability-band');
    act(() => {
      fireEvent.change(within(band).getByRole('combobox', { name: 'Group by' }), { target: { value: 'failure_mode' } });
      fireEvent.change(within(band).getByRole('combobox', { name: 'Top' }), { target: { value: '10' } });
    });
    const both = (call: V2Call) => call.url.searchParams.get('groupBy') === 'failure_mode' && call.url.searchParams.get('limit') === '10';
    await waitFor(() => expect(calls.some(both)).toBe(true));
  });

  it('filter race review: Top 10 and back to Top 5 after a grouping, in one transition, asks for Top 5', async () => {
    await loaded();
    const band = screen.getByTestId('reliability-band');
    const top = within(band).getByRole('combobox', { name: 'Top' });
    act(() => {
      fireEvent.change(within(band).getByRole('combobox', { name: 'Group by' }), { target: { value: 'failure_mode' } });
      fireEvent.change(top, { target: { value: '10' } });
      fireEvent.change(top, { target: { value: '5' } });
    });
    const back = (call: V2Call) => call.url.searchParams.get('groupBy') === 'failure_mode' && call.url.searchParams.get('limit') === '5';
    await waitFor(() => expect(calls.some(back)).toBe(true));
  });

  it('band below 640 px: one summary button "Review month · grouping · top"; the three fields open in its sheet', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: !query.includes('min-width'), media: query, addEventListener: () => undefined, removeEventListener: () => undefined }));
    await loaded();
    const band = screen.getByTestId('reliability-band');
    expect(within(band).getAllByRole('button')).toHaveLength(1);
    expect(within(band).getByRole('button', { name: /March 2027 · window 1 Jan – 31 Mar 2027 · By asset · Top 5/ })).toBeInTheDocument();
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

describe('page 21: one card, one help, the warning note (rulings 21.3, 21.4, S6, S14)', () => {
  it('heading for screen readers, one help button, no count pill, no ⓘ; the help holds the old ⓘ words', async () => {
    await loaded();
    expect(within(card()).getByRole('heading', { level: 2, name: 'Top bad actors' })).toHaveClass('sr-only');
    const helps = screen.getAllByRole('button', { name: /^About this card: / });
    expect(helps.map((button) => button.getAttribute('aria-label'))).toEqual(['About this card: Top bad actors']);
    expect(screen.queryByTestId('bad-actor-count')).toBeNull();
    expect(screen.queryByRole('button', { name: 'About Top bad actors' })).toBeNull();
    fireEvent.click(helps[0]);
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: 'About top bad actors' })).toBeInTheDocument();
    expect(within(dialog).getByTestId('bad-actor-window')).toHaveTextContent('Rolling 90 days: 1 Jan – 31 Mar 2027 (both included).');
    expect(dialog).toHaveTextContent('Value basis: Economic impact (lost sales + incremental costs) (the view frozen when the periods were approved)');
    expect(within(dialog).getByTestId('bad-actor-basis')).toHaveTextContent('attributed to the asset (and failure mode) of their cause stop.');
  });

  it('periods left out: one warning note "Totals are incomplete:" in words without a second colon', async () => {
    report = { ...REPORT, valuationStatus: 'provisional', periods: 30, approvedPeriods: 10, uncoveredPeriods: 20 };
    await loaded();
    const note = screen.getByTestId('bad-actor-excluded');
    expect(note).toHaveAttribute('role', 'status');
    expect(note.textContent?.startsWith('Totals are incomplete:')).toBe(true);
    expect(note).toHaveTextContent('20 periods not included because no approved plan or declared target covers them');
    expect(note).not.toHaveTextContent('included: No approved');
  });

  it('every period left out and no rows: the note and the empty text both show; approved periods only: no note', async () => {
    report = { ...REPORT, items: [], valuationStatus: 'provisional', periods: 30, approvedPeriods: 0, uncoveredPeriods: 30 };
    const view = renderPage();
    expect(await screen.findByText('No approved loss or stops in this window.')).toBeInTheDocument();
    expect(screen.getByTestId('bad-actor-excluded')).toHaveTextContent('30 periods not included');
    view.unmount();
    report = REPORT;
    await loaded();
    expect(screen.queryByTestId('bad-actor-excluded')).toBeNull();
  });
});

describe('page 21: the table (rulings S7, S8, 21.5–21.7)', () => {
  it('headings carry the unit and the currency; cells print bare figures and keep their hints', async () => {
    await loaded();
    expect(screen.getAllByRole('columnheader').map((th) => th.textContent)).toEqual([
      '#', 'Asset', 'Approved lost quantity (t)', 'Approved value (USD)', 'Incidents', 'Unplanned downtime', 'Bad-actor trigger', 'Investigation',
    ]);
    const value = screen.getAllByTestId('bad-actor-value')[0];
    expect(value.textContent?.startsWith('30,000')).toBe(true);
    expect(value).not.toHaveTextContent('USD');
    expect(value).not.toHaveTextContent(/exchange rate/);
    const firstRow = within(bodyRows()[0]).getAllByRole('cell');
    expect(firstRow[2].textContent).toBe('100');
    expect(screen.getAllByTestId('bad-actor-value')[1]).toHaveTextContent('Not valued');
    expect(screen.getAllByTestId('bad-actor-value')[2]).toHaveTextContent('(partly valued)');
    expect(within(bodyRows()[2]).getByText('No approved value')).toBeInTheDocument();
  });

  it('asset: "CODE · Name" with the exit glyph, the link to its unplanned stops of the window, its name kept', async () => {
    await loaded();
    const asset = screen.getAllByTestId('bad-actor-asset')[0];
    expect(asset.textContent).toBe('EXT-1 · Extruder');
    expect(asset.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
    expect(asset.getAttribute('href')).toContain('assets=a1');
    expect(asset.getAttribute('href')).toContain('classes=unplanned');
    expect(asset).toHaveAccessibleName('EXT-1 · Extruder: open its unplanned stops of the review window');
  });

  it('trigger: status badges from one tone map (warning, never red), the figure line and when it fired', async () => {
    const { container } = renderPage();
    await screen.findByTestId('bad-actor-report');
    const cells = screen.getAllByTestId('bad-actor-trigger');
    expect(cells.map((cell) => cell.dataset.state)).toEqual(['over_threshold', 'fired', 'below', 'off']);
    const badges = cells.map((cell) => cell.querySelector('[data-tone]') as HTMLElement);
    expect(badges.map((badge) => badge.textContent)).toEqual(['Over the limit', 'Triggered', 'Below the limit', 'Trigger off']);
    expect(badges.map((badge) => badge.dataset.tone)).toEqual(['warning', 'warning', 'neutral', 'neutral']);
    expect(badges.map((badge) => badge.querySelector('svg') !== null)).toEqual([true, true, false, false]);
    expect(container.querySelector('[class*="destructive"]')).toBeNull();
    expect(cells[1]).toHaveTextContent('5 h 30 min of 4 h same-mode downtime (critical-asset limit)');
    expect(cells[1]).not.toHaveTextContent('halved');
    expect(cells[1]).toHaveTextContent('Fired 21 Mar 16:30');
    expect(cells[3].textContent).toBe('Trigger off');
  });

  it('investigation: its own column; a linked case opens it; an open recommendation opens RCA analysis › Recommended', async () => {
    await loaded();
    const rows = bodyRows();
    expect(within(rows[1]).getByTestId('event-rca-chip')).toHaveAttribute('href', '/rca/c9');
    expect(within(rows[1]).queryByTestId('start-rca')).toBeNull();
    const chip = within(rows[2]).getByRole('link', { name: 'Investigation recommended: open the recommendations' });
    expect(chip).toHaveAttribute('href', '/rca?tab=recommended');
    const cell = chip.closest('td') as HTMLElement;
    expect(within(cell).getByTestId('start-rca')).toBeInTheDocument();
    expect(within(within(rows[2]).getByTestId('bad-actor-trigger')).queryByTestId('start-rca')).toBeNull();
  });

  it('roles: Start investigation for investigation writers only; the recommendation link for every reader', async () => {
    actAs('production_accountant');
    const view = renderPage();
    await screen.findByTestId('bad-actor-report');
    expect(screen.queryByTestId('start-rca')).toBeNull();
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

  it('no foot strip: the window once in the short form beside the month, no "Next" link (owner 9 Dec 2026)', async () => {
    await loaded();
    expect(screen.queryByTestId('reliability-foot-strip')).toBeNull();
    expect(screen.queryByRole('link', { name: /^Next: / })).toBeNull();
    const window = screen.getByTestId('bad-actor-review-window');
    expect(window).toHaveTextContent('Window 1 Jan – 31 Mar 2027');
    expect(window).toHaveClass('text-sm', 'text-muted-foreground');
    expect(within(screen.getByRole('group', { name: 'Reliability scope' })).getByTestId('bad-actor-review-window')).toBe(window);
  });

  it('error: the message and Retry, never the empty text', async () => {
    reply = (call) => (call.url.pathname.endsWith('/reports/bad-actors') ? jsonResponse(500, errorBody('INTERNAL', 'boom')) : undefined);
    renderPage();
    expect(await screen.findByRole('button', { name: 'Retry' })).toBeInTheDocument();
    expect(screen.queryByText('No approved loss or stops in this window.')).toBeNull();
  });

  it('loading: a skeleton with the header, the tab row and the band kept', async () => {
    reply = (call) => (call.url.pathname.endsWith('/reports/bad-actors') ? (new Promise<Response>(() => undefined) as unknown as Response) : undefined);
    renderPage();
    // the band appears once the plant clock has answered (the month it offers); the report stays loading
    expect(await screen.findByRole('group', { name: 'Reliability scope' })).toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Reliability analysis pages' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Bad actors' })).toBeInTheDocument();
  });
});
