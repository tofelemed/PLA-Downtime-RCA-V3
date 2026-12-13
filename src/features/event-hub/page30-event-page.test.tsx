import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { EventRevisionView, ProductionEventHistoryView, ProductionEventView } from '@/api/v2/types/events';
import { actAs } from '@/test/acting-user';
import { ASSETS, DEMO_STOP, GEARBOX, history, LOSS_DAY, LOSSES, OPEN_ITEM, OPEN_STOP, PERIODS, REASONS, REVISIONS, STATEMENT, SUPERSEDED, USERS } from './page30-fixtures';

const world = vi.hoisted(() => ({
  event: null as unknown, history: null as unknown, losses: null as unknown, declared: false, rcaTitle: 'Extruder1 gearbox trip 2026-10-17 08:00 (EXT1-Main)' as string | null,
  recommendations: [] as unknown[], skipped: null as string | null,
}));
const stub = (data: unknown) => ({ data, isLoading: false, isError: false, error: null, refetch: vi.fn() });

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('./event-hub-frame', () => ({ EventHubFrame: ({ children }: { children: ReactNode }) => children }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'UTC', source: 'tenant', loading: false }) }));
vi.mock('@/features/accounting-mode/use-loss-accounting-mode', () => ({ useLossAccountingMode: () => ({ isDeclared: world.declared, anyDeclared: world.declared, isDay: world.declared, isLoading: false }) }));
vi.mock('@/features/ux-kit/labels/use-user-names', () => ({ useUserNames: () => ({ nameOf: (id: string) => USERS[id] ?? 'Former user', isLoading: false }) }));
vi.mock('@/features/ux-kit/labels/use-asset-names', () => ({ useAssetNames: () => ({ nameOf: (id: string | null | undefined) => (id ? ASSETS[id] ?? '' : '') }) }));
vi.mock('@/features/master-data/reliability/work-orders/work-order-table', () => ({ WorkOrderTable: () => <table aria-label="Operations" /> }));
vi.mock('@/api/v2/queries/production-events', async (original) => ({
  ...(await original<typeof import('@/api/v2/queries/production-events')>()),
  useProductionEvent: () => stub(world.event),
  useProductionEventHistory: () => stub(world.history),
  useEventAttributedLosses: () => stub(world.losses),
}));
vi.mock('@/api/v2/queries/period-overview', () => ({ usePeriodSummaries: () => ({ data: { pages: [{ items: PERIODS }] }, isLoading: false, isError: false, error: null, hasNextPage: false }) }));
vi.mock('@/api/v2/queries/production-days', () => ({ useProductionDay: () => stub({ accounting: { statement: STATEMENT, incomplete: 0 } }) }));
vi.mock('@/api/v2/queries/rca-cases', async (original) => ({
  ...(await original<typeof import('@/api/v2/queries/rca-cases')>()),
  useRcaCase: () => (world.rcaTitle ? stub({ title: world.rcaTitle }) : { ...stub(undefined), isError: true }),
  useRcaRecommendations: () => stub(world.recommendations),
}));
vi.mock('@/api/v2/queries/rca-knowledge', async (original) => ({ ...(await original<typeof import('@/api/v2/queries/rca-knowledge')>()), useSimilarKnowledge: () => stub([]) }));
vi.mock('@/api/v2/queries/stop-verification', () => {
  const command = () => ({ submit: vi.fn(async () => undefined), isPending: false, error: null, data: world.skipped ? { skipped: [{ eventId: 'e2', reason: world.skipped }] } : undefined });
  return { useVerifyStops: command, useValidateFailure: command };
});
vi.mock('@/api/v2/queries/reliability-work-orders', async (original) => ({
  ...(await original<typeof import('@/api/v2/queries/reliability-work-orders')>()),
  useRepairEvidence: () => stub({ reason: null, activeRepairSeconds: 1800, waitingSeconds: 0, repairStart: '2026-10-17T08:10:00.000Z', repairEnd: '2026-10-17T08:40:00.000Z', activeOperations: 1, operations: 1, openOperations: 0 }),
}));
vi.mock('./use-event-hub-env', async (original) => ({
  ...(await original<typeof import('./use-event-hub-env')>()),
  useEventHubEnv: () => ({
    tenantId: 'tenant-a', timezone: 'UTC', timezoneIsFallback: false, unitsLoading: false, reasonCodes: [], allReasonCodes: [], units: [{ id: 'u1', code: 'Extruder1', name: 'HDPE Extruder 1', siteId: null }],
    unitName: () => 'HDPE Extruder 1', unitCode: () => null, reasonName: (id: string | null | undefined) => (id ? REASONS[id] ?? 'Unknown' : '—'),
  }),
}));

const { EventDetailPage } = await import('./event-detail-page');

let client: QueryClient;
const openEvent = (event: ProductionEventView, { search = '', listSearch = '/events?kinds=downtime', items = [] as ProductionEventHistoryView['reviewItems'], revisions = undefined as EventRevisionView[] | undefined } = {}) => {
  Object.assign(world, { event, history: history(items, revisions) });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[{ pathname: `/events/${event.id}`, search, state: { listSearch } }]}>
        <Routes>
          <Route path="/events/:eventId" element={<EventDetailPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

beforeEach(() => {
  Object.assign(world, { losses: LOSSES, declared: false, rcaTitle: 'Extruder1 gearbox trip 2026-10-17 08:00 (EXT1-Main)', recommendations: [], skipped: null });
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-11-13T08:00:00.000Z') });
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ items: [], nextCursor: null }), { status: 200, headers: { 'Content-Type': 'application/json' } })));
  actAs('SuperAdmin');
});
afterEach(() => {
  client.clear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const header = () => screen.getByRole('heading', { level: 1 }).closest('header') as HTMLElement;
const labels = () => screen.getByRole('region', { name: 'Event state' });
const card = (title: string) => screen.getByRole('heading', { level: 2, name: title }).closest('section') as HTMLElement;
const follows = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
const openInvestigation = () => {
  fireEvent.click(within(header()).getByRole('button', { name: 'Investigation' }));
  return screen.getByRole('dialog', { name: 'Investigation' });
};

describe('page 30: header and labels (owner 13 Dec 2026)', () => {
  it('header: the opener as the parent link, the event as the title, View accounting and Investigation beside it', () => {
    openEvent(GEARBOX);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Stop · 17 Oct 08:00–09:00');
    const parent = within(header()).getByTestId('page-parent');
    expect(parent).toHaveTextContent(/^Events$/);
    expect(parent).toHaveAttribute('href', '/events?kinds=downtime');
    expect(parent.querySelector('[data-exit-glyph]')).toBeNull();
    expect(screen.queryByRole('link', { name: /Event Hub/ })).toBeNull();
    const accounting = within(header()).getByRole('link', { name: 'View accounting' });
    expect(accounting.querySelector('[data-exit-glyph]')).toBeNull();
    expect(follows(accounting, within(header()).getByRole('button', { name: 'Investigation' }))).toBe(true);
    expect(within(header()).queryByRole('button', { name: /Edit \/ code/ })).toBeNull();
    expect(document.title.startsWith('Stop · 17\u00a0Oct\u00a008:00')).toBe(true);
  });

  it('one row of labels, all the same badge: unit, asset, duration and the states', () => {
    openEvent(GEARBOX, { items: [OPEN_ITEM] });
    const row = labels();
    expect(within(header()).getByRole('region', { name: 'Event state' })).toBe(row);
    expect(within(row).getByTestId('event-unit')).toHaveTextContent('HDPE Extruder 1');
    expect(within(row).getByTestId('event-asset')).toHaveTextContent('Main drive and gearbox');
    expect(within(row).getByTestId('event-duration')).toHaveTextContent('1 h');
    expect(within(row).getByLabelText('Coding state: Coded')).toBeInTheDocument();
    expect(within(row).getByTestId('verification-chip')).toHaveTextContent(/^Verified$/);
    expect(within(row).getByText('Investigation completed').closest('a')).toBeNull();
    expect(within(row).getByTestId('event-accounting-state')).toHaveTextContent('Accounting: approved');
    expect(within(row).getByRole('link', { name: '1 source conflict to decide' }).getAttribute('href')).toContain('tab=conflicts');
    expect(within(row).getByTestId('event-revision')).toHaveTextContent(/^Revision 6$/);
    for (const badge of [within(row).getByTestId('event-unit'), within(row).getByTestId('event-revision'), within(row).getByTestId('event-accounting-state')]) expect(badge).toHaveAttribute('data-tone');
    expect(screen.getAllByRole('region', { name: 'Event state' })).toHaveLength(1);
  });

  it('an analysis opener, an open stop, a production loss day', () => {
    const { unmount } = openEvent(GEARBOX, { listSearch: '/downtime/stops?units=u1' });
    expect(within(header()).getByTestId('page-parent')).toHaveTextContent('Stops & timeline');
    unmount();
    const open = openEvent(OPEN_STOP);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Stop · since 12 Nov 06:50');
    expect(within(labels()).getByTestId('event-duration')).toHaveTextContent('Ongoing');
    expect(within(labels()).getByTestId('event-duration').querySelector('svg')).not.toBeNull();
    open.unmount();
    openEvent(LOSS_DAY);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Production loss · 30 Oct');
    expect(within(labels()).queryByTestId('event-duration')).toBeNull();
  });

  it('one accounting link on the page', () => {
    openEvent(GEARBOX);
    expect(screen.getAllByRole('link', { name: /View accounting/ })).toHaveLength(1);
    expect(screen.queryByText(/Open the day's accounting statement|Open the period in the Accounting statement/)).toBeNull();
  });

  it('the periods this event touches: a label opening the list; old ?tab=periods links open it', () => {
    const { unmount } = openEvent(GEARBOX);
    const label = within(labels()).getByTestId('periods-label');
    expect(label).toHaveTextContent(/^1 period$/);
    expect(screen.queryByRole('heading', { name: 'Periods this event touches' })).toBeNull();
    fireEvent.click(label);
    expect(screen.getByRole('dialog', { name: 'Periods this event touches' })).toBeInTheDocument();
    unmount();
    openEvent(GEARBOX, { search: '?tab=periods' });
    const periods = screen.getByRole('dialog', { name: 'Periods this event touches' });
    expect(periods).toHaveAttribute('id', 'periods');
    expect(within(periods).getByTestId('impacted-period')).toHaveTextContent('17 Oct · Shift A06:00–14:00');
    expect(within(periods).getByTestId('impacted-period-workflow').querySelector('svg')).not.toBeNull();
  });

  it('replaced and demo events', () => {
    const demo = openEvent(DEMO_STOP);
    const chip = within(labels()).getByTestId('verification-chip');
    expect(chip).toHaveTextContent('Not verified');
    expect(chip).toHaveAttribute('data-tone', 'unknown');
    expect(chip.querySelector('svg')).not.toBeNull();
    demo.unmount();
    openEvent(SUPERSEDED);
    expect(within(labels()).getByText('Superseded')).toBeInTheDocument();
    expect(screen.getByTestId('event-replaced')).toHaveTextContent('This stop was replaced by a split or merge.');
    expect(screen.getByRole('link', { name: 'Open the newer stop' })).toHaveAttribute('href', '/events/e9');
  });
});

describe('page 30: cards', () => {
  it('event card: no "?", the commands in the head (Edit / code primary, Split secondary), the facts in words', () => {
    openEvent(GEARBOX);
    const event = card('Event');
    const head = within(event).getByTestId('section-head');
    expect(within(head).queryByRole('button', { name: /^About this card/ })).toBeNull();
    const parts = [within(head).getByRole('button', { name: 'Edit / code' }), within(head).getByRole('button', { name: 'Split' })];
    expect(follows(parts[0], parts[1])).toBe(true);
    expect(parts[0]).toHaveClass('bg-primary');
    expect(parts[1]).toHaveClass('bg-surface-raised', 'text-foreground');
    expect(within(event).getByTestId('event-source')).toHaveTextContent('Unit state · Derived · start, end and asset come from it');
    expect(within(event).getByTestId('event-severity')).toHaveTextContent('Not set');
    expect(within(event).getByTestId('failure-severity')).toHaveTextContent('Critical');
    const terms = within(event).getAllByRole('term').map((term) => term.textContent);
    for (const absent of ['Start', 'Unit', 'Kind']) expect(terms).not.toContain(absent);
  });

  it('event card: the declared loss in one row; Retract apart; read-only reasons', () => {
    const { unmount } = openEvent(LOSS_DAY);
    expect(within(card('Event')).getByTestId('declared-loss')).toHaveTextContent('25 t · planned 240 t · actual 215 t');
    expect(within(card('Event')).queryByText('Shortfall')).toBeNull();
    unmount();
    const demo = openEvent(DEMO_STOP);
    const head = within(card('Event')).getByTestId('section-head');
    expect(within(head).queryByRole('button', { name: 'Retract this stop' })).toBeNull();
    expect(within(card('Event')).getByRole('button', { name: 'Retract this stop' })).toBeInTheDocument();
    demo.unmount();
    actAs('production_accountant');
    const sara = openEvent(GEARBOX);
    expect(within(card('Event')).getByTestId('event-read-only')).toHaveAttribute('title', expect.stringContaining('operators, production engineers'));
    expect(within(card('Event')).queryByRole('button', { name: 'Edit / code' })).toBeNull();
    sara.unmount();
    actAs('SuperAdmin');
    openEvent(SUPERSEDED);
    expect(within(card('Event')).getByTestId('event-read-only')).toHaveTextContent('Replaced: read only');
  });

  it('coding verification: who coded, verified and validated; Verify coding in the head; a refusal as a note', () => {
    const { unmount } = openEvent(GEARBOX);
    const verification = card('Coding verification');
    // fix round 30.1: the author of the coding in force, not Maryam's later entry that only closed the investigation
    expect(within(verification).getByTestId('verification-coded-by')).toHaveTextContent(/^Coded by Omid, 17 Oct 08:20$/);
    expect(verification).toHaveTextContent('Coding verified by Shirin, 18 Oct 16:42');
    expect(verification).toHaveTextContent('Failure detail validated by Farid, 18 Oct 16:43');
    unmount();
    actAs('production_engineer');
    world.skipped = 'OWN_CODING';
    openEvent(DEMO_STOP);
    const demo = card('Coding verification');
    expect(within(within(demo).getByTestId('section-head')).getByRole('button', { name: 'Verify coding' })).toBeEnabled();
    expect(within(demo).getByRole('status')).toHaveTextContent('Not recorded: you entered its current coding — another supervisor verifies it.');
  });

  it('investigation: no card; the header’s Investigation dialog with the linked investigation, the similar list and the action', () => {
    actAs('reliability_engineer');
    const { unmount } = openEvent(DEMO_STOP);
    expect(screen.queryByRole('heading', { level: 2, name: 'Investigation' })).toBeNull();
    const investigation = openInvestigation();
    expect(within(investigation).getByRole('link', { name: 'Create or link investigation' })).toBeInTheDocument();
    const linked = within(investigation).getByTestId('event-rca-case');
    expect(linked).toHaveTextContent('Extruder1 gearbox trip 2026-10-17 08:00 (EXT1-Main)');
    expect(linked).toHaveAttribute('href', '/rca/rca-2');
    // fix round 30.4: one muted line, not the empty-state block with its icon
    const empty = within(investigation).getByText('No similar past investigation found.');
    expect(empty.tagName).toBe('P');
    expect(empty).toHaveClass('text-sm', 'text-muted-foreground');
    expect(within(investigation).getByTestId('similar-knowledge').querySelector('svg')).toBeNull();
    unmount();
    world.rcaTitle = null;
    const failed = openEvent(GEARBOX);
    const completed = openInvestigation();
    expect(within(completed).queryByRole('link', { name: 'Create or link investigation' })).toBeNull();
    expect(within(completed).getByTestId('event-rca-case')).toHaveTextContent('Open the linked investigation');
    failed.unmount();
    actAs('Operator');
    openEvent({ ...OPEN_STOP, states: { ...OPEN_STOP.states, rca: 'required' } } as ProductionEventView);
    expect(openInvestigation()).toHaveTextContent('Reliability engineers and manager approvers start investigations.');
  });

  it('attributed losses: short label, the status badge, quantities, value and basis for money roles only', () => {
    const { unmount } = openEvent(GEARBOX);
    const losses = card('Attributed losses');
    expect(within(losses).getByTestId('attributed-period-link')).toHaveTextContent('17 Oct · Shift A');
    const status = within(losses).getByTestId('attributed-status');
    expect(status).toHaveTextContent('Approved · revision 3');
    expect(status.querySelector('svg')).not.toBeNull();
    expect(within(losses).getByTestId('attributed-quantity')).toHaveTextContent('Availability 28 t');
    expect(losses).toHaveTextContent('4,200 USD');
    expect(within(within(losses).getByTestId('section-head')).getByTestId('attributed-valuation-view')).toHaveTextContent('Value basis: Contribution margin');
    unmount();
    actAs('Operator');
    openEvent(GEARBOX);
    expect(card('Attributed losses')).not.toHaveTextContent(/4,200|Value basis/);
    expect(within(card('Attributed losses')).queryByRole('button', { name: 'Display currency' })).toBeNull();
  });

  it('attributed losses: "Provisional" takes the app’s pending glyph, as the Day accounting marker does (fix round 30.3)', () => {
    world.losses = { ...LOSSES, items: [{ ...LOSSES.items[0], status: 'provisional', lifecycle: 'draft', revision: 1 }] };
    openEvent(GEARBOX);
    const status = within(card('Attributed losses')).getByTestId('attributed-status');
    expect(status).toHaveTextContent('Provisional · revision 1');
    expect(status).toHaveAttribute('data-tone', 'warning');
    expect(status.querySelector('svg.lucide-circle-dashed')).not.toBeNull();
    expect(status.querySelector('svg.lucide-triangle-alert')).toBeNull();
    expect(within(card('Attributed losses')).getByTestId('attributed-status').querySelector('svg.lucide-circle-check')).toBeNull();
  });

  it('attributed losses: a valued zero says why, "0 USD · no lost sale: demand was not constrained" (owner D30)', () => {
    const [stored] = LOSSES.items[0].values ?? [];
    const zero = { ...stored, amount: '0.00000000', zeroReason: 'demand_not_constrained' };
    world.losses = { ...LOSSES, valuationView: 'economic_impact', items: [{ ...LOSSES.items[0], values: [zero] }] };
    const { unmount } = openEvent(GEARBOX);
    const value = within(card('Attributed losses')).getByTestId('attributed-value');
    expect(value).toHaveTextContent(/^0\sUSD · no lost sale: demand was not constrained$/);
    expect(card('Attributed losses')).not.toHaveTextContent('demand_not_constrained');
    expect(within(card('Attributed losses')).queryByRole('button', { name: /^About this card/ })).toBeNull();
    unmount();
    // a zero stored before the reason was (no reason sent) reads as before: the amount alone
    world.losses = { ...LOSSES, items: [{ ...LOSSES.items[0], values: [{ ...zero, zeroReason: null }] }] };
    openEvent(GEARBOX);
    expect(within(card('Attributed losses')).getByTestId('attributed-value')).toHaveTextContent(/^0\sUSD$/);
  });

  it('attributed losses: the declared-plant empty text', () => {
    Object.assign(world, { declared: true, losses: { ...LOSSES, items: [] } });
    openEvent(GEARBOX);
    expect(card('Attributed losses')).toHaveTextContent('No loss lines: on a declared plant stops create none. The day’s declared loss is in Day accounting.');
  });

  it('day accounting: one card, no "?", the statement as a table; the bento grid', () => {
    openEvent(GEARBOX, { search: '?tab=periods' });
    expect(screen.getAllByRole('heading', { name: 'Day accounting' })).toHaveLength(1);
    expect(within(card('Day accounting')).queryByRole('button', { name: /^About this card/ })).toBeNull();
    expect(within(card('Day accounting')).getByRole('table', { name: 'Day accounting' })).toBeInTheDocument();
    const grid = screen.getByTestId('event-bento');
    expect(grid).toHaveClass('grid', 'xl:grid-cols-3');
    expect(card('Event')).toHaveClass('xl:col-span-2');
    expect(screen.getByRole('navigation', { name: 'Event details' })).toBeInTheDocument();
    expect(within(screen.getByRole('navigation', { name: 'Event details' })).getByRole('link', { name: 'Values' })).toHaveAttribute('aria-current', 'page');
  });
});

describe('page 30: detail views', () => {
  it('views: order, labels without counts; the revision in the state strip, no foot strip', () => {
    const { unmount } = openEvent(GEARBOX, { items: [OPEN_ITEM] });
    const nav = screen.getByRole('navigation', { name: 'Event details' });
    expect(within(nav).getAllByRole('link').map((link) => link.textContent)).toEqual(['Values', 'Source conflicts', 'Evidence', 'History', 'Repair', 'Duplicates & repeats']);
    expect(screen.getByTestId('event-revision')).toHaveTextContent(/^Revision 6$/);
    expect(within(screen.getByTestId('event-view')).queryByRole('button', { name: /^About this card/ })).toBeNull();
    expect(screen.queryByTestId('event-foot-strip')).toBeNull();
    expect(screen.queryByRole('link', { name: /^Next: / })).toBeNull();
    unmount();
    const day = openEvent(LOSS_DAY);
    expect(within(screen.getByRole('navigation', { name: 'Event details' })).getAllByRole('link')).toHaveLength(4);
    day.unmount();
    const review = openEvent(GEARBOX, { search: '?tab=review' });
    expect(within(screen.getByRole('navigation', { name: 'Event details' })).getByRole('link', { name: 'Source conflicts' })).toHaveAttribute('aria-current', 'page');
    review.unmount();
    openEvent(GEARBOX, { search: '?tab=related' });
    expect(screen.getByTestId('event-revision')).toHaveTextContent('Revision 6');
    expect(screen.queryByRole('link', { name: /^Next: / })).toBeNull();
  });

  it('owner 13 Dec 2026: Evidence and History (and the revision label) for audit readers only', () => {
    actAs('Operator');
    const { unmount } = openEvent(GEARBOX, { search: '?tab=history' });
    const nav = screen.getByRole('navigation', { name: 'Event details' });
    expect(within(nav).getAllByRole('link').map((link) => link.textContent)).toEqual(['Values', 'Source conflicts', 'Repair', 'Duplicates & repeats']);
    expect(within(nav).getByRole('link', { name: 'Values' })).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByTestId('event-revision')).toBeNull();
    unmount();
    actAs('manager_approver');
    openEvent(GEARBOX, { search: '?tab=history' });
    expect(within(screen.getByRole('navigation', { name: 'Event details' })).getByRole('link', { name: 'History' })).toHaveAttribute('aria-current', 'page');
  });

  it('values: kept rows, no line under the table, override and difference badges, field words', () => {
    openEvent(GEARBOX);
    const view = screen.getByTestId('source-effective');
    expect(within(view).queryByTestId('values-not-recorded')).toBeNull();
    expect(view).not.toHaveTextContent('APM alert type');
    expect(within(view).getByRole('columnheader', { name: 'From the source' })).toBeInTheDocument();
    const asset = within(view).getByText('Asset').closest('tr') as HTMLElement;
    expect(within(asset).getByTestId('override-badge')).toHaveTextContent('Changed by Omid');
    const differs = within(asset).getByTestId('differs-badge');
    expect(differs).toHaveAttribute('data-tone', 'warning');
    expect(differs.querySelector('svg')).not.toBeNull();
  });

  it('source conflicts: the open item with its two values and Dismiss; none → the empty text', () => {
    const { unmount } = openEvent(GEARBOX, { search: '?tab=conflicts', items: [OPEN_ITEM] });
    const item = screen.getByTestId('review-item');
    expect(item).toHaveTextContent('Source now reports a different reason');
    expect(within(item).getByText('Open').closest('[data-tone]')).toHaveAttribute('data-tone', 'warning');
    expect(within(item).getByTestId('review-item-values')).toHaveTextContent('In use: MECH-GEARBOX · Gearbox failure · From the source: ELEC-TRIP · Electrical trip');
    expect(within(item).getByRole('button', { name: 'Dismiss' })).toBeInTheDocument();
    unmount();
    openEvent(GEARBOX, { search: '?tab=conflicts' });
    expect(screen.getByText('No source conflicts.')).toBeInTheDocument();
  });

  it('evidence: short received time and the message disclosure', () => {
    openEvent(GEARBOX, { search: '?tab=evidence' });
    const panel = screen.getByTestId('evidence-panel');
    expect(panel).toHaveTextContent('Revision 1 · received 17 Oct 08:01');
    expect(within(panel).getByText('Show the message as received (for support)')).toBeInTheDocument();
    expect(panel).not.toHaveTextContent(/payload/i);
  });

  it('evidence: Start, then End, then the other facts as delivered, in the short plant form (fix round 2, 30.14)', () => {
    const delivered = { ...REVISIONS[0], sourceFacts: { unitId: 'u1', endTime: '2026-10-17T09:00:00.000Z', startTime: '2026-10-17T08:00:00.000Z', reasonCodeId: 'r-trip' } };
    openEvent(GEARBOX, { search: '?tab=evidence', revisions: [delivered] });
    const facts = screen.getByTestId('evidence-panel').querySelector('dl') as HTMLElement;
    expect(within(facts).getAllByRole('term').map((term) => term.textContent)).toEqual(['Start', 'End', 'Unit', 'Reason']);
    expect(within(facts).getAllByRole('definition').map((value) => value.textContent).slice(0, 2)).toEqual(['17\u00a0Oct\u00a008:00', '17\u00a0Oct\u00a009:00']);
    expect(facts).not.toHaveTextContent('2026-10-17');
  });

  it('a derived stop’s stored "State engine: " prefix reads "Unit state: ": no "engine" on the card, in Values or in Evidence (30.17)', () => {
    const minted = 'State engine: internal stop';
    const delivered = REVISIONS.map((entry, index) => (index === 0 ? { ...entry, sourceFacts: { ...entry.sourceFacts, description: minted }, effectiveFacts: { ...entry.effectiveFacts, description: minted } } : entry));
    const { unmount } = openEvent({ ...GEARBOX, description: minted }, { revisions: delivered });
    expect(within(card('Event')).getByText('Unit state: internal stop')).toBeInTheDocument();
    expect(within(screen.getByTestId('source-effective')).getAllByText('Unit state: internal stop').length).toBeGreaterThan(0);
    expect(document.body.textContent).not.toMatch(/\bengine\b/i);
    unmount();
    openEvent({ ...GEARBOX, description: minted }, { search: '?tab=evidence', revisions: delivered });
    expect(screen.getByTestId('evidence-panel')).toHaveTextContent('Unit state: internal stop');
    // the message as received stays raw behind its closed disclosure (30.14); everything on screen reads the label
    const shown = document.body.cloneNode(true) as HTMLElement;
    shown.querySelectorAll('details > :not(summary)').forEach((node) => node.remove());
    expect(shown.textContent).not.toMatch(/\bengine\b/i);
  });

  it('history: the baseline coding names its absent reason in words and leaves no empty part (fix round 2, 30.15)', () => {
    openEvent(GEARBOX, { search: '?tab=history' });
    const baseline = screen.getByText('Coding 1').closest('li') as HTMLElement;
    expect(baseline).toHaveTextContent(/^Coding 1 · Not coded · Unplanned \/ Availability · by System \(unit state\) · 17 Oct 08:00$/);
    expect(baseline.textContent).not.toContain('—');
  });

  it('repair: the facts in words; the operations link with the exit glyph for reliability engineers only', () => {
    actAs('reliability_engineer');
    const { unmount } = openEvent(GEARBOX, { search: '?tab=repair' });
    const facts = screen.getByTestId('repair-evidence');
    for (const text of ['Active repair30 min', 'None recorded', '17 Oct 08:10–08:40', '1 of 1 counted as active repair']) expect(facts).toHaveTextContent(text);
    expect(screen.getByRole('link', { name: 'Work-order operations' }).querySelector('[data-exit-glyph]')).not.toBeNull();
    unmount();
    actAs('Operator');
    openEvent(GEARBOX, { search: '?tab=repair' });
    expect(screen.queryByRole('link', { name: 'Work-order operations' })).toBeNull();
  });
});
