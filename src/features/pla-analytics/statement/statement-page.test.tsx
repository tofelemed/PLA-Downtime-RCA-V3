import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { LossStatementRowView, LossStatementView } from '@/api/v2/types/loss-statement';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ session: { tenant: { id: 'tenant-a' } } }) }));
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/event-hub/use-event-hub-env', () => ({ useEventHubEnv: () => ({ timezone: 'Asia/Tehran', units: [], unitName: (id: string) => `Unit ${id}` }) }));
let today: string | null = null;
vi.mock('@/features/ux-kit/use-plant-clock-day', () => ({ usePlantClockDay: () => ({ dayStart: '06:00', today, loading: false, error: null, retry: vi.fn() }) }));

const OWNER: LossStatementView = {
  planned: '240',
  actual: '208',
  shortfall: '32',
  availability: '23',
  performance: '11',
  quality: '6',
  transitionWithinStandard: '0', transitionOverStandard: '0', idleNoDemand: '0',
  unaccountedClassified: '0',
  grossAttributed: '40',
  recovery: '8',
  recoveryVerified: true,
  netAccounted: '32',
  toleranceAdjustment: '0',
  unaccounted: '0',
  uom: 't',
  revisionState: 'provisional',
};

const row = (periodId: string, over: Partial<LossStatementRowView> = {}): LossStatementRowView => ({
  periodId,
  planId: 'plan-1',
  unitId: 'u1',
  unitName: 'HDPE Train',
  localDate: '2026-10-29',
  shiftName: null,
  grain: 'day',
  basis: 'declared',
  revisionState: 'provisional',
  statement: OWNER,
  ...over,
});

let rows: LossStatementRowView[] = [row('p-28', { localDate: '2026-10-28' }), row('p-29')];
let total: LossStatementView | null = OWNER;
let asked: unknown[] = [];
let quality: { missingCount: number; provisionalCount: number; notes: string[] } = { missingCount: 0, provisionalCount: 1, notes: ['incomplete_periods'] };
/** a window longer than one page: the first page has a cursor, the tail request answers with `tailRows` */
let nextCursor: string | null = null;
let tailRows: LossStatementRowView[] = [];
vi.mock('@/api/v2/queries/loss-statement', () => ({
  useLossStatement: (query: { limit?: number } | null) => {
    asked.push(query);
    const tail = query?.limit === 200;
    const items = tail ? tailRows : rows;
    return {
      data: query ? { pages: [{ data: { total, incomplete: 1, grain: null, items, nextCursor: tail ? null : nextCursor }, isProvisional: true, dataQuality: quality, coverage: { ratio: 0.98 }, policyVersion: 'v2', asOf: '2026-11-11T19:31:00.000Z', calculationRunId: null }] } : undefined,
      isLoading: false,
      isError: false,
      error: null,
      hasNextPage: false,
      isFetchingNextPage: false,
      fetchNextPage: vi.fn(),
      refetch: vi.fn(),
    };
  },
}));

const { parseScope } = await import('../model/analytics-scope');
const { StatementPage } = await import('./statement-page');

const SEARCH = 'from=2026-10-28T02:30:00.000Z&to=2026-10-30T02:30:00.000Z&window=dates&units=u1';

function Where() {
  const location = useLocation();
  return <p data-testid="where">{`${location.pathname}${location.search}`}</p>;
}

function renderPage(search = SEARCH) {
  const scope = parseScope(new URLSearchParams(search), 0);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[`/pla-analytics/statement?${search}`]}>
        <Routes>
          <Route path="/pla-analytics/statement" element={<StatementPage scope={scope} />} />
          <Route path="/pla-analytics/statement/day/:date" element={<Where />} />
          <Route path="/pla-analytics/statement/days" element={<Where />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const reset = () => {
  rows = [row('p-28', { localDate: '2026-10-28' }), row('p-29')];
  total = OWNER;
  quality = { missingCount: 0, provisionalCount: 1, notes: ['incomplete_periods'] };
  nextCursor = null;
  tailRows = [];
  today = null;
};

describe('PLA Accounting statement page (owner 13 Dec 2026, CPA standard)', () => {
  it('asks for the scope and shows five KPI cards — label, icon, value — each opening its rows', () => {
    reset();
    asked = [];
    renderPage();
    expect(asked[0]).toMatchObject({ from: '2026-10-28T02:30:00.000Z', to: '2026-10-30T02:30:00.000Z', unitIds: ['u1'] });
    const cards = within(screen.getByTestId('statement-kpis')).getAllByRole('link');
    expect(cards.map((card) => card.dataset.testid)).toEqual(['statement-kpi-planned', 'statement-kpi-actual', 'statement-kpi-shortfall', 'statement-kpi-netAccounted', 'statement-kpi-unaccounted']);
    expect(within(cards[0]).getByTestId('kpi-card-value')).toHaveTextContent('240 t');
    expect(cards[0].getAttribute('href')).toBe('/pla-analytics/statement/days?from=2026-10-28T02%3A30%3A00.000Z&to=2026-10-30T02%3A30%3A00.000Z&window=dates&units=u1');
    expect(cards[3].getAttribute('href')).toContain('/pla-analytics/losses?');
    expect(cards[4].getAttribute('href')).toContain('/pla-analytics/reconciliation?');
    // the meaning is the hover line only
    expect(within(cards[4]).getByRole('tooltip')).toHaveTextContent('Shortfall no cause explains yet. Negative is over-accounted.');
  });

  it('the statement card: owner order, recovery "−" between gross and net, one badge, "?" with the identity only, ONE "!"', async () => {
    reset();
    renderPage();
    const sheet = within(screen.getByTestId('statement-sheet'));
    expect(sheet.getByRole('heading', { name: 'Statement · t' })).toBeInTheDocument();
    expect(sheet.getAllByTestId('statement-row').map((r) => r.dataset.key)).toEqual([
      'planned', 'actual', 'shortfall', 'availability', 'performance', 'quality', 'grossAttributed', 'recovery', 'netAccounted', 'unaccounted',
    ]);
    expect(sheet.getAllByTestId('statement-row')[7]).toHaveTextContent(/^Verified recovery−8$/);
    expect(sheet.getAllByText('Provisional')).toHaveLength(1);
    expect(sheet.getAllByTestId('statement-notices')).toHaveLength(1);
    expect(sheet.getByTestId('statement-notices')).toHaveAccessibleName(/^Incomplete: 1 period not in the total/);
    await userEvent.click(sheet.getByRole('button', { name: 'About this card: Statement · t' }));
    const dialog = screen.getByRole('dialog', { name: 'About the statement' });
    expect(within(dialog).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['How the figures fit together']);
    expect(dialog).toHaveTextContent('Net accounted 32 t + unaccounted 0 t = shortfall 32 t');
  });

  it('losses by kind beside it: bars with their figure, each kind opening its records; no export or report link on the page', () => {
    reset();
    renderPage();
    const kinds = within(screen.getByTestId('statement-kinds'));
    expect(kinds.getAllByTestId('statement-kind').map((r) => r.dataset.key)).toEqual(['availability', 'performance', 'quality']);
    expect(kinds.getByRole('link', { name: 'Equipment downtime loss' }).getAttribute('href')).toContain('oee=availability');
    expect(kinds.getByRole('link', { name: 'Quality loss' }).getAttribute('href')).toContain('/pla-analytics/reconciliation?');
    expect(screen.queryByText(/export/i)).toBeNull();
    expect(screen.queryAllByRole('link').filter((link) => (link.getAttribute('href') ?? '').startsWith('/reports'))).toEqual([]);
  });

  it('the bento: statement left; losses by kind and Recent days right; no Per day table on the page', () => {
    reset();
    renderPage();
    const [left, right] = Array.from(screen.getByTestId('statement-bento').children);
    expect(within(left as HTMLElement).getByTestId('statement-sheet')).toBeInTheDocument();
    expect(Array.from(right.children).map((card) => (card as HTMLElement).dataset.testid)).toEqual(['statement-kinds', 'statement-recent-days']);
    expect(screen.queryByTestId('statement-rows')).toBeNull();
  });

  it('Recent days: the two latest days before today, newest first, five figures, one value per cell', () => {
    reset();
    today = '2026-10-30';
    rows = [row('p-27', { localDate: '2026-10-27' }), row('p-28', { localDate: '2026-10-28' }), row('p-29'), row('p-30', { localDate: '2026-10-30' })];
    renderPage();
    const table = within(screen.getByTestId('statement-recent-days')).getByRole('table');
    expect(table).toHaveClass('text-[13px]');
    expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Day', 'Revision', 'Planned', 'Actual', 'Shortfall', 'Net', 'Unaccounted']);
    const body = within(table).getAllByRole('row').slice(1);
    expect(body).toHaveLength(2);
    expect(within(body[0]).getAllByRole('cell')[0]).toHaveTextContent(/29 Oct 2026$/);
    expect(within(body[1]).getAllByRole('cell')[0]).toHaveTextContent(/28 Oct 2026$/);
    expect(within(body[0]).getAllByTestId(/^statement-cell-/).map((cell) => cell.textContent)).toEqual(['240', '208', '32', '32', '0']);
  });

  it('a long window (more than one page): the newest days come from one request of its last four plant days', () => {
    reset();
    asked = [];
    nextCursor = 'c-1';
    tailRows = [row('t-28', { localDate: '2026-10-28' }), row('t-29', { statement: { ...OWNER, planned: '99' } })];
    renderPage();
    expect(asked).toContainEqual(expect.objectContaining({ from: '2026-10-28T02:30:00.000Z', to: '2026-10-30T02:30:00.000Z', limit: 200 }));
    const body = within(within(screen.getByTestId('statement-recent-days')).getByRole('table')).getAllByRole('row').slice(1);
    expect(body).toHaveLength(2);
    expect(within(body[0]).getAllByTestId('statement-cell-planned')[0]).toHaveTextContent('99');
  });

  it('a Recent days row opens the day sub page with the same scope', async () => {
    reset();
    renderPage(`${SEARCH}&focus=p-29`);
    const body = within(within(screen.getByTestId('statement-recent-days')).getByRole('table')).getAllByRole('row').slice(1);
    expect(body[0]).toHaveClass('cursor-pointer');
    await userEvent.click(body[0]);
    const where = screen.getByTestId('where').textContent ?? '';
    expect(where.startsWith('/pla-analytics/statement/day/2026-10-29?')).toBe(true);
    const params = new URLSearchParams(where.split('?')[1]);
    expect(params.get('units')).toBe('u1');
    expect(params.get('from')).toBe('2026-10-28T02:30:00.000Z');
    expect(params.has('focus')).toBe(false);
    expect(params.has('back')).toBe(false);
  });

  it('"All days" (secondary, small) opens the Per day page with the same scope', async () => {
    reset();
    renderPage();
    const allDays = within(screen.getByTestId('statement-recent-days')).getByRole('link', { name: 'All days' });
    await userEvent.click(allDays);
    expect(screen.getByTestId('where')).toHaveTextContent('/pla-analytics/statement/days?from=2026-10-28T02%3A30%3A00.000Z&to=2026-10-30T02%3A30%3A00.000Z&window=dates&units=u1');
  });

  it('several periods a day: the day is a heading over its rows, unit and shift each in their own column', () => {
    reset();
    rows = [row('a', { unitId: 'u1', grain: 'shift', shiftName: 'A' }), row('b', { unitId: 'u2', unitName: 'Extruder1', grain: 'shift', shiftName: 'B' })];
    renderPage(SEARCH.replace('&units=u1', ''));
    const table = within(screen.getByTestId('statement-recent-days')).getByRole('table');
    expect(within(table).getAllByRole('columnheader').slice(0, 3).map((h) => h.textContent)).toEqual(['Unit', 'Shift', 'Revision']);
    expect(within(table).getByRole('rowheader', { name: '29 Oct 2026' })).toBeInTheDocument();
    expect(within(table).getByText('Extruder1').closest('td')).not.toBeNull();
  });

  it('drops the Revision column only when the whole window is approved (window counts)', () => {
    reset();
    quality = { missingCount: 0, provisionalCount: 0, notes: [] };
    renderPage();
    expect(screen.queryByRole('columnheader', { name: 'Revision' })).toBeNull();
  });

  it('opened from an event, the statement card leads back to it', () => {
    reset();
    renderPage(`${SEARCH}&source=event:e-7`);
    expect(within(screen.getByTestId('statement-sheet')).getByRole('link', { name: 'Back to the event' })).toHaveAttribute('href', '/events/e-7');
  });

  it('units of measure that cannot be added: no total, the one "!" lists each notice, each figure carries its unit', async () => {
    reset();
    total = null;
    quality = { missingCount: 0, provisionalCount: 1, notes: ['uom_mixed'] };
    rows = [row('a', { localDate: '2026-10-28' }), row('b', { statement: { ...OWNER, uom: 'm3' } })];
    renderPage();
    const notices = screen.getByTestId('statement-notices');
    expect(notices).toHaveAccessibleName(/^Incomplete: 1 period not in the total.* No total: the selected units report in different units of measure\.$/);
    await userEvent.hover(notices);
    expect((await screen.findAllByText('No total: the selected units report in different units of measure.', { selector: 'li' })).length).toBeGreaterThan(0);
    expect(within(screen.getByTestId('statement-sheet')).getByText('No complete period to state in this selection.')).toBeInTheDocument();
    expect(within(screen.getAllByTestId('statement-cell-planned')[0]).getByText('240 m3')).toBeInTheDocument();
  });
});
