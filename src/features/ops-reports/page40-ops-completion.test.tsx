import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import type { HandoverEventView, ProductionRowView, ShiftHandoverView } from '@/api/v2/types/ops-reports';
import type { MonthCloseView } from '@/api/v2/types/month-close';
import { viewportMatcher } from '@/features/rca/pages/page18-test-render';

vi.mock('@/features/pla-analytics/reports/use-declared-capacity', () => ({ useDeclaredCapacity: () => ({ declared: false, loading: false }) }));
vi.mock('@/features/auth/use-capabilities', () => ({ useCapabilities: () => ({ canViewAnalysis: true, canViewMoney: true, canWriteEvents: false }) }));
vi.mock('@/features/event-hub/use-event-hub-env', () => ({ useEventHubEnv: () => ({ timezone: 'Asia/Tehran', unitName: (id: string) => id }) }));
vi.mock('@/features/downtime-analysis/model/use-shift-options', () => ({ useShiftOptions: () => [{ value: 'A', label: 'A' }] }));
vi.mock('./components/report-export-bar', () => ({ ReportExportBar: () => null }));
vi.mock('./components/loss-breakdown-cards', () => ({ LossBreakdownCards: () => null }));

const world = vi.hoisted(() => ({ handover: null as unknown }));
const ready = (data: unknown) => ({ data, isLoading: false, isError: false, error: null, refetch: () => undefined });
const product: ProductionRowView = {
  key: '2026-10-17', productId: 'p1', productCode: 'HD5218', productName: 'Film', uom: 't', capacity: '20', target: '41', actual: '38', gross: '40', good: '38', prime: '37.2', wideSpec: '0.3',
  downgrade: null, transitionOffGrade: null, scrap: null, rework: null, unclassified: null, recovered: null, offGrade: '0.5', primeYield: '0.979', planAttainment: '0.927', slices: 2, completeSlices: 1,
} as ProductionRowView;
const event: HandoverEventView = {
  id: 'e1', unitId: 'u1', unitName: 'Extruder 1', physicalType: 'downtime', open: true, codingState: 'uncoded', verified: false, start: '2026-11-12T03:30:00.000Z', end: null, seconds: null,
  reason: null, asset: 'Main drive', fromProduct: null, toProduct: null, description: null,
};
const handover: ShiftHandoverView = {
  localDate: '2026-11-12', shiftName: 'A', from: '2026-11-12T02:30:00.000Z', to: '2026-11-12T14:30:00.000Z',
  instances: [{ unitId: 'u1', unitName: 'Extruder 1', crewName: 'A', from: '', to: '', excluded: false }],
  production: [product],
  eventStatus: [{ physicalType: 'downtime', events: 6, open: 1, uncoded: 2, coded: 4, verified: 3, seconds: '5820', uncodedSeconds: '2400', oldestUncodedEnd: null }],
  events: [event], eventsTruncated: true,
  notes: [{ id: 'n1', unitId: 'u1', localDate: '2026-11-12', shiftName: 'A', body: 'Screen pack changed', createdAt: '2026-11-12T05:50:00.000Z', createdBy: 'x', authorName: 'Omid' }],
  calculationRunIds: [],
};
const transition = {
  eventId: 'e7', unitId: 'u1', unitName: null, start: '2026-10-17T08:00:00Z', end: null, seconds: null, fromProductId: 'p1', fromProduct: null, toProductId: 'p2', toProduct: 'EX3',
  catalystFamily: null, operatingMode: null, standardId: 's1', referenceSeconds: '3600', referenceOffgrade: null, excessSeconds: null, uom: 't', allowanceLoss: '1', excessLoss: '2', offGrade: '0', noStandard: false, calculated: true,
};
const tracker = {
  openCases: { total: 3, overdue: 1, byStatus: [{ key: 'Closure Review', count: 1 }], byAge: [{ key: '0-30', count: 3 }] },
  openActions: { total: 4, byDue: [{ key: 'overdue', count: 2 }], byAge: [{ key: '0-30', count: 4 }] },
  closedActions: { done: 1, withDueDate: 1, onTime: 1, late: 0, onTimeRate: '1' },
  closedCases: { closed: 0, meanDaysToClose: null },
  asOf: '2026-11-13T00:00:00.000Z',
};
vi.mock('@/api/v2/queries/shift-handover', () => ({ useShiftHandover: () => ready({ data: world.handover ?? handover, isProvisional: false }), useCreateShiftNote: () => ({ submit: vi.fn(), isPending: false, isError: false, error: null }) }));
vi.mock('@/api/v2/queries/ops-reports', () => ({
  useEventStatus: () => ready({ rows: handover.eventStatus, asOf: '' }),
  useRestatements: () => ready({ rows: [{ periodId: 'p9', unitId: 'u1', unitName: null, localDate: '2026-10-21', shiftName: 'A', revision: 2, approvedAt: null, afterClose: false, treatment: null, postingDate: null, uom: 't', goodBefore: '10', goodAfter: '9', goodDelta: '-1' }], truncated: false }),
  useQualityDispositions: () => ready({ groups: [{ dispositionClass: 'downgrade', state: 'approved', productId: null, productCode: null, uom: 't', lots: 2, quantity: '12.5' }], pending: 1, oldestPendingAt: '2026-11-01T04:00:00.000Z' }),
  useTransitionPerformance: () => ready({ transitions: [transition], truncated: false, pairs: [] }),
  useRcaActionTracker: () => ready(tracker),
  useProductionByProduct: () => ready({ data: { rows: [product] }, isProvisional: false, coverage: { from: '', to: '', ratio: 1 } }),
}));

const { ReportChrome } = await import('@/features/pla-analytics/components/report-chrome');
const { EventStatusCard } = await import('./daily/event-status-card');
const { ProductionRows } = await import('./daily/production-rows');
const { MonthStatusCard } = await import('./monthly/month-status-card');
const { RestatementsCard } = await import('./monthly/restatements-card');
const { DispositionsCard } = await import('./quality/dispositions-card');
const { PrimeYieldTrend } = await import('./quality/prime-yield-trend');
const { TransitionsReport } = await import('./transitions/transitions-report');
const { RcaActionTrackerReport } = await import('./rca/rca-action-tracker-report');
const { ShiftHandoverReport } = await import('./shift/shift-handover-report');
const { HandoverEventsTable } = await import('./shift/handover-events-table');

const SCOPE = { unitIds: ['u1'], from: '2026-10-14T02:30:00.000Z', to: '2026-11-13T02:30:00.000Z', approvedOnly: true, windowLabel: 'Last 30 days', ledger: 'plan' } as Parameters<typeof EventStatusCard>[0]['scope'];
const MONTH = {
  monthKey: '1405-08', calendar: 'persian', state: 'open', deadlines: { timezone: 'Asia/Tehran' },
  prerequisites: { approved: 1, periods: 2, certifiedDays: 0, days: 30, missingPeriodCount: 0, openProposalCount: 0 },
  signOffs: { quantitiesClosedBy: null, quantitiesClosedAt: null, materialityRequired: false, financeSignedOffBy: null, financeSignedOffAt: null, lockedBy: null, lockedAt: null },
} as unknown as MonthCloseView;

/** Where a row click led: the router's path and query. */
function Where() {
  const location = useLocation();
  return <span data-testid="where">{`${location.pathname}${location.search}`}</span>;
}
const onReports = (node: ReactNode) => render(<MemoryRouter><ReportChrome approvedOnly ownEmpty>{node}<Where /></ReportChrome></MemoryRouter>);
const hrefOf = (name: string | RegExp) => screen.getByRole('link', { name }).getAttribute('href');

afterEach(() => vi.unstubAllGlobals());

describe('page 40 Reports: a "?" only where a formula matters (owner P01 D4)', () => {
  it.each([
    ['Events: coding and verification', () => <EventStatusCard scope={SCOPE} />],
    ['Certification', () => <MonthStatusCard view={MONTH} />],
    ['Restatements', () => <RestatementsCard scope={SCOPE} />],
    ['Lot dispositions', () => <DispositionsCard scope={SCOPE} />],
  ])('%s: a list or status card, no "?"', (title, card) => {
    onReports(card());
    expect(screen.getByRole('heading', { name: title })).toBeInTheDocument();
    expect(screen.queryAllByRole('button', { name: /^About this card/ })).toHaveLength(0);
  });

  it('grade transitions keep the excess formula; RCA actions have none; the shift handover only on its production', async () => {
    const { unmount } = onReports(<TransitionsReport scope={SCOPE} />);
    for (const title of ['By product change', 'Transitions']) expect(screen.getByRole('button', { name: `About this card: ${title}` })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'About this card: Transitions' }));
    expect(await screen.findByRole('dialog')).toHaveTextContent('Against standard = Duration − Standard');
    unmount();
    const rca = onReports(<RcaActionTrackerReport scope={SCOPE} />);
    expect(screen.queryAllByRole('button', { name: /^About this card/ })).toHaveLength(0);
    rca.unmount();
    onReports(<ShiftHandoverReport scope={SCOPE} dayStart="06:00" />);
    expect(screen.getAllByRole('button', { name: /^About this card/ }).map((button) => button.getAttribute('aria-label'))).toEqual(['About this card: Production by product']);
  });
});

describe('page 40 Reports: row drills (ruling 15)', () => {
  it('a handover event and a grade transition open their event page from the whole row, no link in a cell (owner P01)', () => {
    const { unmount } = onReports(<ShiftHandoverReport scope={SCOPE} dayStart="06:00" />);
    const events = screen.getByTestId('handover-events');
    expect(within(events).getByRole('link', { name: /Event Hub/ }).getAttribute('href')).toMatch(/^\/events\?/);
    expect(within(events).getAllByRole('link')).toHaveLength(1);
    fireEvent.click(screen.getByText(/07:00 – ongoing/));
    expect(screen.getByTestId('where')).toHaveTextContent('/events/e1');
    unmount();
    onReports(<TransitionsReport scope={SCOPE} />);
    const list = screen.getByTestId('transition-list');
    expect(within(list).queryByRole('link')).toBeNull();
    fireEvent.click(within(list).getByText('17 Oct 11:30'));
    expect(screen.getByTestId('where')).toHaveTextContent('/events/e7');
  });

  it('a cut event list of the shift is the events card\'s "!", one hover line', () => {
    onReports(<ShiftHandoverReport scope={SCOPE} dayStart="06:00" />);
    const glyph = within(screen.getByTestId('handover-events')).getByTestId('handover-truncated');
    expect(glyph).toHaveAccessibleName('Showing the first 100 events of the shift; the Event Hub lists all of them.');
    expect(screen.getByTestId('handover-events')).not.toHaveTextContent(/first 100 events/);
  });

  it('RCA actions: the overdue actions open the actions tab; statuses read the RCA words in their tones', () => {
    onReports(<RcaActionTrackerReport scope={SCOPE} />);
    expect(hrefOf(/Overdue/)).toBe('/rca?tab=actions&mine=false&overdue=true');
    const status = within(screen.getByTestId('rca-cases-status')).getByText('Closure review');
    expect(status.closest('[data-tone]')).not.toBeNull();
  });
});

describe('page 40 Reports: words and short plant dates (rulings 10, 11, 12, 20)', () => {
  it('a transition reads "Ongoing" and "Not recorded", its start in the short form, its excess sign neutral', () => {
    onReports(<TransitionsReport scope={SCOPE} />);
    const list = screen.getByTestId('transition-list');
    expect(list).toHaveTextContent('Not recorded → EX3');
    expect(within(list).getAllByText('Ongoing').length).toBeGreaterThan(0);
    expect(list).not.toHaveTextContent(/Running|\d{4}-\d{2}-\d{2}/);
    expect(list).toHaveTextContent('17 Oct 11:30');
  });

  it('prime yield, handover notes, restatements and dispositions read short dates', () => {
    const yieldCard = onReports(<PrimeYieldTrend scope={SCOPE} />);
    expect(screen.getByTestId('quality-yield-trend')).toHaveTextContent('17 Oct');
    expect(screen.getByTestId('quality-yield-trend')).not.toHaveTextContent(/\d{4}-\d{2}-\d{2}/);
    yieldCard.unmount();
    const notes = onReports(<ShiftHandoverReport scope={SCOPE} dayStart="06:00" />);
    expect(screen.getByTestId('shift-note')).toHaveTextContent('12 Nov 09:20');
    notes.unmount();
    const restated = onReports(<RestatementsCard scope={SCOPE} />);
    expect(screen.getByTestId('restatement-row')).toHaveTextContent('Not recorded · 21 Oct · A');
    restated.unmount();
    onReports(<DispositionsCard scope={SCOPE} />);
    expect(screen.getByTestId('quality-pending')).toHaveAccessibleName('1 lot waits for a quality decision (oldest since 1 Nov 07:30).');
    expect(screen.getByTestId('quality-dispositions')).toHaveTextContent('Not recorded');
  });
});

describe('page 40 Reports: tables of more than three columns stack below 640 px (ruling 16)', () => {
  it('production rows: the product with its badge, then every figure by name', () => {
    vi.stubGlobal('matchMedia', viewportMatcher(390));
    onReports(<ProductionRows rows={[product]} caption="Production by product" />);
    expect(screen.getAllByRole('columnheader')).toHaveLength(1);
    const row = screen.getByTestId('report-stacked');
    expect(row).toHaveTextContent('HD5218 · Film');
    expect(within(row).getByText('Actuals incomplete')).toBeInTheDocument();
    for (const name of ['Plan', 'Actual', 'Plan attainment', 'Prime', 'Wide spec', 'Off-grade', 'Prime yield', 'Capacity']) expect(row).toHaveTextContent(name);
  });

  it('handover events: the time first, then every fact; the row opens its event page', () => {
    vi.stubGlobal('matchMedia', viewportMatcher(390));
    onReports(<HandoverEventsTable events={[event]} timeZone="Asia/Tehran" />);
    const row = screen.getByTestId('report-stacked');
    expect(row).toHaveTextContent(/07:00 – ongoing/);
    fireEvent.click(row);
    expect(screen.getByTestId('where')).toHaveTextContent('/events/e1');
    for (const fact of ['Extruder 1', 'Stop', 'Not coded', 'Main drive', 'Ongoing']) expect(row).toHaveTextContent(fact);
  });

  it('at 1440 the tables keep their columns', () => {
    onReports(<ProductionRows rows={[product]} caption="Production by product" />);
    expect(screen.getAllByRole('columnheader').length).toBeGreaterThan(3);
    expect(screen.queryByTestId('report-stacked')).toBeNull();
  });
});

describe('page 40 Reports: the shift handover’s own words (UI review 40.1, 40.2)', () => {
  afterEach(() => {
    world.handover = null;
  });

  it('a shift without output or events: each card says why once, never the generic empty block', () => {
    world.handover = { ...handover, production: [], eventStatus: [], events: [], eventsTruncated: false, notes: [] };
    onReports(<ShiftHandoverReport scope={SCOPE} dayStart="06:00" />);
    expect(within(screen.getByTestId('handover-production')).getByText('No production recorded in this shift.')).toBeInTheDocument();
    const events = screen.getByTestId('handover-events');
    expect(within(events).getAllByText('No events in this shift.')).toHaveLength(1);
    expect(within(events).queryByRole('table')).toBeNull();
    expect(screen.queryByText('No data for these dates')).toBeNull();
    expect(screen.queryByText('Try other dates or units')).toBeNull();
  });

  it('role check #3: a shift with an event but no coding rows shows the event table without an empty state above it', () => {
    world.handover = { ...handover, eventStatus: [], events: [event], eventsTruncated: false };
    onReports(<ShiftHandoverReport scope={SCOPE} dayStart="06:00" />);
    const events = screen.getByTestId('handover-events');
    expect(within(events).getAllByRole('table')).toHaveLength(1);
    expect(screen.queryByText('No data for these dates')).toBeNull();
  });

  it('no window or crew line above the cards: the band names the date and the shift (owner P01)', () => {
    world.handover = { ...handover, instances: [{ ...handover.instances[0], crewName: 'Crew A' }] };
    onReports(<ShiftHandoverReport scope={SCOPE} dayStart="06:00" />);
    expect(screen.queryByTestId('handover-window')).toBeNull();
    expect(screen.getByTestId('shift-handover')).not.toHaveTextContent(/Crew A/);
  });
});
