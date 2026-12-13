import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { PeriodSummaryView } from '@/api/v2/types/period-overview';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
const header = vi.hoisted(() => ({ unit: null as { id: string; name: string } | null }));
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: { tenant: { id: 'tenant-a' }, unit: header.unit } }) }));
vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));
vi.mock('@/features/ux-kit/use-plant-timezone', () => ({ usePlantTimezone: () => ({ timezone: 'Asia/Tehran', source: 'plant', loading: false }) }));

const asked = vi.hoisted(() => ({ list: [] as unknown[], statement: [] as unknown[] }));
const data = vi.hoisted(() => ({ rows: [] as unknown[], plan: null as unknown, planError: false, incomplete: 3, total: { planned: '1680', actual: '1631.1', shortfall: '48.9', unaccounted: '-35.4', uom: 't', revisionState: 'provisional' } as unknown }));
const pager = { pageIndex: 0, pageSize: 20, pageSizeOptions: [20], setPageSize: vi.fn(), canPrevious: false, canNext: false, previous: vi.fn(), next: vi.fn(), first: vi.fn(), pageCount: null, totalCount: 2, rangeStart: 1, rangeEnd: 2, isFetchingPage: false, mode: 'append' as const, loadMore: vi.fn(), hasMore: false };
vi.mock('@/api/v2/queries/period-summaries', () => ({
  usePeriodSummaryList: (query: unknown) => {
    asked.list.push(query);
    return { rows: data.rows, pager, status: { isLoading: false, isError: false } };
  },
}));
vi.mock('@/api/v2/queries/loss-statement', () => ({
  useLossStatement: (query: unknown) => {
    asked.statement.push(query);
    return { data: { pages: [{ data: { total: data.total, incomplete: data.incomplete, items: [], nextCursor: null }, dataQuality: { notes: [] } }] }, isError: false };
  },
}));
vi.mock('@/api/v2/queries/plans', () => ({ usePlans: () => ({ data: { pages: [{ items: [{ id: 'plan-1', name: 'Extruder1 HD5502' }], nextCursor: null }] } }) }));
vi.mock('@/api/v2/queries/period-overview', () => ({ usePlan: (id: string | null) => ({ data: id && !data.planError ? data.plan : undefined, isError: Boolean(id) && data.planError }) }));
vi.mock('@/api/v2/queries/units', () => ({ useUnits: () => ({ data: { pages: [{ items: [{ id: 'u1', code: 'E1', name: 'HDPE Extruder 1', siteId: null }], nextCursor: null }] } }) }));

const { PeriodAccountingPage } = await import('./period-accounting-page');
const { PlanRegisterRedirect } = await import('@/features/period-register/plan-register-redirect');

const sla = { stage: 'preparation', submitDueAt: '', approveDueAt: '', dueAt: '2026-12-13T14:30:00.000Z', overdue: false, ageSeconds: 0, pausedSeconds: 0, onHold: false, escalationLevel: 0, escalatedTo: null, rejections: 0, rejectionEscalated: false, dayEnd: '', policyVersion: 1 };
const row = (periodId: string, over: Partial<PeriodSummaryView>): PeriodSummaryView => ({
  periodId, planId: null, unitId: 'u1', utcStart: '2026-12-12T02:30:00.000Z', utcEnd: '2026-12-12T14:30:00.000Z', localDate: '2026-12-12', shiftName: 'Day', isDayGrain: false,
  lossBasis: 'declared', isExcluded: false, exclusionKind: null, stateReadiness: 'open', workflowState: 'draft', revision: null, publishedRevision: null, run: null,
  plan: { uom: 't', target: '336', actual: '322.5', gap: '13.5', attributed: '13.5', toleranceAdjustment: '0', residual: '-2.4', overAccounted: null, overproduction: null, tolerance: null, residualState: 'over_accounted', flags: [] },
  coverageRatio: null, qualityStates: [], productIds: [], sla: sla as PeriodSummaryView['sla'], ...over,
});

function Where() {
  const { pathname, search, state } = useLocation();
  return <output data-testid="where" data-state={JSON.stringify(state)}>{`${pathname}${search}`}</output>;
}

function renderAt(path: string) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/period-accounting" element={<><PeriodAccountingPage /><Where /></>} />
          <Route path="/plans/:planId" element={<PlanRegisterRedirect />} />
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const table = () => within(screen.getByTestId('period-register-card')).getByRole('table');
/** What a cell shows: the screen-reader row hint of the first cell is left out. */
const cellTexts = (row: HTMLElement) =>
  within(row).getAllByRole('cell').map((cell) => Array.from(cell.childNodes).filter((node) => !(node instanceof HTMLElement && node.classList.contains('sr-only'))).map((node) => node.textContent).join(''));

describe('/period-accounting — the Period register (owner P02 D1, D6, D8, D12)', () => {
  beforeEach(() => {
    asked.list = [];
    asked.statement = [];
    header.unit = null;
    data.plan = null;
    data.planError = false;
    data.incomplete = 3;
    data.rows = [row('p-day', {}), row('p-whole', { localDate: '2026-12-11', shiftName: null, isDayGrain: true, plan: null, workflowState: 'none', sla: null })];
  });

  it('shows its title under the sidebar section, the filters top right and four KPI cards from the window statement', () => {
    renderAt('/period-accounting');
    expect(screen.getByRole('heading', { level: 1, name: 'Period accounting' })).toBeInTheDocument();
    expect(screen.getByText('Production loss analysis')).toBeInTheDocument();
    const filters = screen.getByRole('group', { name: 'Period filters' });
    expect(within(filters).getByTestId('register-state')).toHaveValue('');
    expect(within(filters).getByTestId('register-view')).toHaveValue('current');
    const kpis = screen.getByTestId('register-kpis');
    expect(within(kpis).getAllByRole('link').map((card) => card.getAttribute('href'))).toEqual(Array(4).fill('/pla-analytics/statement'));
    expect(within(screen.getByTestId('register-kpi-unaccounted')).getByTestId('kpi-card-value')).toHaveTextContent('-35.4');
    expect(screen.queryByText('No plan is valid today: choose one in the plan field.')).toBeNull();
  });

  it('states Provisional and one "!" for the periods left out of the totals (invariants 3, 4, 11)', () => {
    renderAt('/period-accounting');
    const card = screen.getByTestId('period-register-card');
    expect(within(card).getByTestId('provisional-mark')).toHaveTextContent('Provisional');
    expect(within(card).getAllByTestId('register-notices')).toHaveLength(1);
    expect(within(card).getByTestId('register-notices')).toHaveAccessibleName(/^3 periods are not in the totals/);
  });

  it('one value per cell, statement words, "—" for missing figures; a shared basis said once, a mixed grain per row (SME S7)', () => {
    renderAt('/period-accounting');
    const headers = within(table()).getAllByRole('columnheader').map((cell) => cell.textContent);
    expect(headers).toEqual(['Date', 'Shift', 'Grain', 'Planned (t)', 'Actual good (t)', 'Coverage', 'Shortfall (t)', 'Unaccounted (t)', 'Unaccounted state', 'State', 'Due']);
    const [, shiftRow, dayRow] = within(table()).getAllByRole('row');
    expect(cellTexts(shiftRow)).toEqual(expect.arrayContaining(['12 Dec', 'Day shift', 'Shift', '336', '322.5', '—', '13.5', '-2.4', 'Over-accounted', 'Draft']));
    expect(cellTexts(dayRow).slice(0, 4)).toEqual(['11 Dec', '—', 'Day', '—']);
    expect(within(screen.getByTestId('register-regime')).getByText('Declared')).toBeInTheDocument();
    expect(within(screen.getByTestId('register-regime')).queryByText('Per shift')).toBeNull();
    expect(screen.queryByRole('columnheader', { name: /^(Gap|Attributed)|^Plan$/ })).toBeNull();
  });

  it('the Plan column appears once a listed period has a plan: its name, or "OT target"', () => {
    data.rows = [row('p-plan', { planId: 'plan-1' }), row('p-ot', {})];
    renderAt('/period-accounting');
    expect(within(table()).getByRole('columnheader', { name: 'Plan' })).toBeInTheDocument();
    expect(within(table()).getByRole('cell', { name: 'Extruder1 HD5502' })).toBeInTheDocument();
    expect(within(table()).getByRole('cell', { name: 'OT target' })).toBeInTheDocument();
  });

  it('the whole row opens the period at its one address, with the register filters for the way back', () => {
    renderAt('/period-accounting?state=draft');
    fireEvent.click(within(table()).getAllByRole('row')[1]);
    expect(screen.getByTestId('where')).toHaveTextContent(/^\/periods\/p-day$/);
    expect(screen.getByTestId('where').dataset.state).toBe(JSON.stringify({ gridSearch: '?state=draft' }));
  });

  it('reads the server with the filters: units of the header unit, state, Unaccounted, revision; newest first', () => {
    header.unit = { id: 'u1', name: 'HDPE Extruder 1' };
    renderAt('/period-accounting?state=stale&residual=above&view=approved');
    const last = asked.list[asked.list.length - 1] as Record<string, unknown>;
    expect(last).toMatchObject({ unitIds: ['u1'], view: 'approved', sort: '-utcStart', workflowState: ['stale'], residualStates: ['unaccounted', 'over_accounted', 'conflict'] });
    expect(asked.statement[asked.statement.length - 1]).toMatchObject({ unitIds: ['u1'], approvedOnly: true });
    expect(screen.getByTestId('register-kpi-planned')).toHaveAttribute('href', '/pla-analytics/statement?units=u1&approved=1');
  });

  it('/plans/:planId opens the register filtered to the plan: its unit and window, a removable chip (D1)', () => {
    data.plan = { id: 'plan-1', name: 'Extruder1 HD5502', version: { unitId: 'u1', validFrom: '2026-10-17T02:30:00.000Z', validTo: '2026-10-19T02:30:00.000Z' } };
    renderAt('/plans/plan-1?state=draft&date=2026-10-17');
    expect(screen.getByTestId('where')).toHaveTextContent(/^\/period-accounting\?plan=plan-1&state=draft$/);
    expect(screen.getByTestId('register-plan-chip')).toHaveTextContent('Plan: Extruder1 HD5502');
    expect(asked.list[asked.list.length - 1]).toMatchObject({ unitIds: ['u1'], from: '2026-10-17T02:30:00.000Z', to: '2026-10-19T02:30:00.000Z' });
    expect(screen.getByTestId('register-kpi-actual')).toHaveAttribute('href', '/pla-analytics/statement?from=2026-10-17T02%3A30%3A00.000Z&to=2026-10-19T02%3A30%3A00.000Z&window=dates&units=u1');
    fireEvent.click(screen.getByTestId('register-plan-chip'));
    expect(screen.getByTestId('where')).toHaveTextContent(/^\/period-accounting\?state=draft$/);
  });

  it('a plan in the link that cannot be read falls back to the header scope and says so in the one "!"', () => {
    data.planError = true;
    renderAt('/period-accounting?plan=gone');
    expect(screen.queryByTestId('register-plan-chip')).toBeNull();
    expect(screen.getAllByTestId('register-notices')).toHaveLength(1);
    expect(screen.getByTestId('register-notices')).toHaveAccessibleName(/^The plan in the link could not be read/);
  });
});
