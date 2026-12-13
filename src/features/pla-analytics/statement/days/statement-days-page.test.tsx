import { useState, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import type { LossStatementRowView, LossStatementView } from '@/api/v2/types/loss-statement';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ session: { tenant: { id: 'tenant-a' } } }) }));
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/api/v2/queries/use-v2-tenant', () => ({ useV2TenantId: () => 'tenant-a' }));
vi.mock('@/features/event-hub/event-hub-env', () => ({ EventHubEnvProvider: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('@/features/event-hub/use-event-hub-env', () => ({ useEventHubEnv: () => ({ timezone: 'Asia/Tehran', units: [], unitName: (id: string) => `Unit ${id}` }) }));

const filterProps: unknown[] = [];
vi.mock('../../components/pla-header-filters', () => ({
  PlaHeaderFilters: (props: unknown) => {
    filterProps.push(props);
    return <div data-testid="analytics-filters" />;
  },
}));

const { parseScope } = await import('../../model/analytics-scope');
vi.mock('../../reports/use-report-scope', () => ({
  useReportScope: () => ({ scope: parseScope(new URLSearchParams(SEARCH), 0), change: vi.fn(), custom: true, clearCustom: vi.fn() }),
}));

const statement = (planned: string): LossStatementView => ({
  planned, actual: '70', shortfall: '10', availability: '6', performance: '2', quality: '1',
  transitionWithinStandard: '0', transitionOverStandard: '0', idleNoDemand: '0', unaccountedClassified: '0',
  grossAttributed: '9', recovery: '1', recoveryVerified: true, netAccounted: '8', toleranceAdjustment: '0', unaccounted: '2',
  uom: 't', revisionState: 'provisional',
});

/** 25 days of one period each: a first page of 20, a second of 5. */
const ALL: LossStatementRowView[] = Array.from({ length: 25 }, (_, index) => ({
  periodId: `p-${index + 1}`, planId: 'plan-1', unitId: 'u1', unitName: 'Extruder1', localDate: `2026-10-${String(index + 1).padStart(2, '0')}`,
  shiftName: null, grain: 'day', basis: 'computed', revisionState: 'provisional', statement: statement(String(index + 1)),
}));

const asked: Array<{ limit?: number }> = [];
vi.mock('@/api/v2/queries/loss-statement', () => ({
  useLossStatement: (query: { limit?: number }) => {
    asked.push(query);
    const size = query.limit ?? 50;
    const [loaded, setLoaded] = useState(1);
    const pageOf = (index: number) => ({
      data: { total: null, incomplete: 0, grain: 'day', items: ALL.slice(index * size, (index + 1) * size), nextCursor: (index + 1) * size < ALL.length ? `c-${index + 1}` : null },
      isProvisional: true, dataQuality: { missingCount: 0, provisionalCount: 1, notes: [] }, coverage: { ratio: 1 }, policyVersion: 'v2', asOf: null, calculationRunId: null,
    });
    const pages = Array.from({ length: loaded }, (_, index) => pageOf(index));
    const hasNextPage = loaded * size < ALL.length;
    const fetchNextPage = () => {
      setLoaded(loaded + 1);
      return Promise.resolve({ data: { pages: Array.from({ length: loaded + 1 }, (_, index) => pageOf(index)) } });
    };
    return { data: { pages }, isLoading: false, isError: false, error: null, isFetching: false, isPlaceholderData: false, hasNextPage, isFetchingNextPage: false, fetchNextPage, refetch: vi.fn() };
  },
}));

const { StatementDaysPage } = await import('./statement-days-page');

const SEARCH = 'from=2026-10-01T02:30:00.000Z&to=2026-10-26T02:30:00.000Z&window=dates&units=u1';

function Where() {
  const location = useLocation();
  return <p data-testid="where">{`${location.pathname}${location.search}`}</p>;
}

function renderDays() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[`/pla-analytics/statement/days?${SEARCH}`]}>
        <Routes>
          <Route path="/pla-analytics/statement/days" element={<StatementDaysPage />} />
          <Route path="/pla-analytics/statement/day/:date" element={<Where />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const bodyRows = () => within(within(screen.getByTestId('statement-rows')).getByRole('table')).getAllByRole('row').slice(1);

describe('Accounting statement › Per day (owner 13 Dec 2026, round 2)', () => {
  it('the parent link returns to the statement with the same scope; the PLA filters top right, no ledger or products', () => {
    renderDays();
    expect(screen.getByRole('heading', { level: 1, name: 'Per day' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Accounting statement' })).toHaveAttribute('href', `/pla-analytics/statement?${SEARCH.replace(/:/g, '%3A')}`);
    expect(screen.getByTestId('analytics-filters')).toBeInTheDocument();
    expect(filterProps.at(-1)).toMatchObject({ showLedger: false, showApproved: true, showProducts: false, custom: true });
  });

  it('pages of 20 from the server’s keyset pages: Next asks for the next page, Previous reads the cache', async () => {
    renderDays();
    expect(asked.at(-1)).toMatchObject({ from: '2026-10-01T02:30:00.000Z', to: '2026-10-26T02:30:00.000Z', unitIds: ['u1'], limit: 20 });
    expect(bodyRows()).toHaveLength(20);
    expect(screen.getByText('1–20')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(await screen.findByText('Page 2 of 2')).toBeInTheDocument();
    expect(bodyRows()).toHaveLength(5);
    expect(within(bodyRows()[0]).getAllByRole('cell')[0]).toHaveTextContent('21 Oct 2026');
    await userEvent.click(screen.getByRole('button', { name: 'Previous page' }));
    expect(bodyRows()).toHaveLength(20);
  });

  it('a row opens that day’s accounting, which then leads back here', async () => {
    renderDays();
    await userEvent.click(bodyRows()[2]);
    const where = screen.getByTestId('where').textContent ?? '';
    expect(where.startsWith('/pla-analytics/statement/day/2026-10-03?')).toBe(true);
    const params = new URLSearchParams(where.split('?')[1]);
    expect(params.get('units')).toBe('u1');
    expect(params.get('back')).toBe('days');
  });
});
