import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { LossStatementRowView, LossStatementView } from '@/api/v2/types/loss-statement';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ session: { tenant: { id: 'tenant-a' } } }) }));
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));
vi.mock('@/features/event-hub/event-hub-env', () => ({ EventHubEnvProvider: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('@/features/event-hub/use-event-hub-env', () => ({ useEventHubEnv: () => ({ timezone: 'Asia/Tehran', units: [], unitName: (id: string) => `Unit ${id}` }) }));

const DAY = { start: '2026-10-29T02:30:00.000Z', end: '2026-10-30T02:30:00.000Z', fromDate: '2026-10-29', toDate: '2026-10-29', days: [] };
const askedDays: Array<[string | null, string | null]> = [];
vi.mock('@/api/v2/queries/plant-clock', () => ({
  usePlantDayRange: (from: string | null, to: string | null) => {
    askedDays.push([from, to]);
    return { range: from ? DAY : null, loading: false, error: null };
  },
}));

const statement = (patch: Partial<LossStatementView> = {}): LossStatementView => ({
  planned: '80', actual: '70', shortfall: '10', availability: '6', performance: '2', quality: '1',
  transitionWithinStandard: '0', transitionOverStandard: '0', idleNoDemand: '0', unaccountedClassified: '0',
  grossAttributed: '9', recovery: '1', recoveryVerified: true, netAccounted: '8', toleranceAdjustment: '0', unaccounted: '2',
  uom: 't', revisionState: 'provisional', ...patch,
});

const period = (periodId: string, over: Partial<LossStatementRowView> = {}): LossStatementRowView => ({
  periodId, planId: 'plan-1', unitId: 'u1', unitName: 'Extruder1', localDate: '2026-10-29', shiftName: 'A', grain: 'shift',
  basis: 'computed', revisionState: 'provisional', statement: statement(), ...over,
});

let periods: LossStatementRowView[] = [];
const asked: unknown[] = [];
vi.mock('@/api/v2/queries/loss-statement', () => ({
  useLossStatement: (query: unknown) => {
    asked.push(query);
    const page = { data: { total: statement({ planned: '240' }), incomplete: 0, grain: 'shift', items: periods, nextCursor: null }, isProvisional: true, dataQuality: { missingCount: 0, provisionalCount: 1, notes: [] }, coverage: { ratio: 1 }, policyVersion: 'v2', asOf: null, calculationRunId: null };
    return { data: query ? { pages: [page] } : undefined, isLoading: false, isError: false, error: null, hasNextPage: false, isFetchingNextPage: false, fetchNextPage: vi.fn(), refetch: vi.fn() };
  },
}));

const { StatementDayPage } = await import('./statement-day-page');

function renderDay(path: string) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/pla-analytics/statement/day/:date" element={<StatementDayPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const PATH = '/pla-analytics/statement/day/2026-10-29?units=u1,u2&window=30d';

describe('Accounting statement › one day (owner 13 Dec 2026)', () => {
  it('names the day, links back to the statement with the same scope, and asks for the plant day’s window on the chosen units', () => {
    periods = [period('p-a'), period('p-b', { shiftName: 'B' })];
    renderDay(PATH);
    expect(screen.getByRole('heading', { level: 1, name: '29 Oct 2026' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Accounting statement' })).toHaveAttribute('href', '/pla-analytics/statement?units=u1%2Cu2&window=30d');
    expect(askedDays).toContainEqual(['2026-10-29', '2026-10-29']);
    expect(asked.at(-1)).toMatchObject({ from: DAY.start, to: DAY.end, unitIds: ['u1', 'u2'], limit: 200 });
    expect(within(screen.getByTestId('statement-sheet')).getAllByTestId('statement-row')[0]).toHaveTextContent(/^Planned production240$/);
  });

  it('several periods: one column per period, the unit over its shifts, the statement rows in order, a button to each period', () => {
    periods = [period('p-a'), period('p-c', { unitId: 'u2', unitName: 'Pelletizer', shiftName: 'A' }), period('p-b', { shiftName: 'B' })];
    renderDay(PATH);
    const card = within(screen.getByTestId('day-periods'));
    expect(card.getByRole('heading', { name: 'By period · t' })).toBeInTheDocument();
    const units = card.getAllByRole('columnheader').filter((cell) => cell.getAttribute('scope') === 'colgroup');
    expect(units.map((cell) => [cell.textContent, cell.getAttribute('colspan')])).toEqual([['Extruder1', '2'], ['Pelletizer', '1']]);
    expect(card.getAllByTestId('day-period-row').map((r) => r.dataset.key)).toEqual([
      'planned', 'actual', 'shortfall', 'availability', 'performance', 'quality', 'grossAttributed', 'recovery', 'netAccounted', 'unaccounted',
    ]);
    expect(card.getAllByTestId('day-period-row')[7]).toHaveTextContent(/^Verified recovery−1−1−1$/);
    expect(card.getAllByTestId('day-period-open').map((link) => link.getAttribute('href'))).toEqual(['/plans/plan-1/periods/p-a', '/plans/plan-1/periods/p-b', '/plans/plan-1/periods/p-c']);
    expect(screen.queryByTestId('day-open-period')).toBeNull();
  });

  it('the bento: statement and losses by kind stacked left, by period right, each column ending on one line', () => {
    periods = [period('p-a'), period('p-b', { shiftName: 'B' })];
    renderDay(PATH);
    const [left, right] = Array.from(screen.getByTestId('statement-bento').children) as HTMLElement[];
    expect(Array.from(left.children).map((card) => (card as HTMLElement).dataset.testid)).toEqual(['statement-sheet', 'statement-kinds']);
    expect(Array.from(right.children).map((card) => (card as HTMLElement).dataset.testid)).toEqual(['day-periods']);
    expect(left).toHaveClass('[&>*:last-child]:flex-1');
  });

  it('opened from the Per day page, its parent link returns there with the same scope', () => {
    periods = [period('p-a'), period('p-b', { shiftName: 'B' })];
    renderDay(`${PATH}&back=days`);
    expect(screen.getByRole('link', { name: 'Per day' })).toHaveAttribute('href', '/pla-analytics/statement/days?units=u1%2Cu2&window=30d');
    expect(screen.queryByRole('link', { name: 'Accounting statement' })).toBeNull();
  });

  it('a day of one period: its statement is the day’s, so no by-period card; the header opens the period', () => {
    periods = [period('p-a', { grain: 'day', shiftName: null })];
    renderDay(PATH);
    expect(screen.queryByTestId('day-periods')).toBeNull();
    expect(screen.getByTestId('day-open-period')).toHaveAttribute('href', '/plans/plan-1/periods/p-a');
    expect(screen.getByTestId('statement-kpi-planned')).toHaveAttribute('href', '/plans/plan-1/periods/p-a');
    const [left, right] = Array.from(screen.getByTestId('statement-bento').children) as HTMLElement[];
    expect([left, right].map((column) => Array.from(column.children).map((card) => (card as HTMLElement).dataset.testid))).toEqual([['statement-sheet'], ['statement-kinds']]);
  });

  it('an address without a production date opens no day', () => {
    renderDay('/pla-analytics/statement/day/yesterday');
    expect(screen.getByText('This address names no production day.')).toBeInTheDocument();
    expect(screen.queryByTestId('statement-day-page')).toBeNull();
  });
});
