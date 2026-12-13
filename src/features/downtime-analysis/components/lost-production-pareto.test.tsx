import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import type { LossTreeGroupView, LossTreeView } from '@/api/v2/types/pla-analytics';
import { MemoryRouter } from 'react-router-dom';
import { parseFilters } from '../model/downtime-filters';
import { LostProductionBody } from './lost-production-pareto';

vi.mock('@/features/pla-analytics/charts/loss-pareto-bars', () => ({
  LossParetoBars: ({ groups }: { groups: readonly LossTreeGroupView[] }) => <div data-testid="loss-pareto-chart" data-bars={groups.length} />,
}));

const group = (key: string, unit: string | null, amount: string | null, cumulativeShare: string | null): LossTreeGroupView => ({
  key, label: `${key.toUpperCase()} name`, unit: unit as string, amount, share: null, cumulativeShare, lines: 1, status: amount === null ? 'unvalued' : 'valued', reasons: amount === null ? ['not_valued'] : [],
});

const view = (groups: LossTreeGroupView[], units: Array<string | null>): LossTreeView => ({
  groupBy: 'reason', metric: 'margin', view: 'contribution_margin', defaultView: false, valuationStatus: 'approved', approvedPeriods: 1, periods: 1, ledger: 'plan', basis: 'b', groups, truncated: 0, calculationRunIds: [],
  totals: units.map((unit) => ({ unit: unit as string, amount: null, lines: 1, groups: 1, status: unit ? 'valued' : 'unvalued', reasons: [] })),
});

const FILTERS = parseFilters(new URLSearchParams('window=30d&units=u1'), Date.parse('2026-11-10T00:00:00.000Z'));
const wrapper = ({ children }: { children: ReactNode }) => <MemoryRouter>{children}</MemoryRouter>;

describe('LostProductionBody (FE-08; owner 13 Dec 2026: one unit at a time, bars then the table)', () => {
  it('shows the chosen unit only: the bars and the table of its groups, never another unit', async () => {
    render(<LostProductionBody data={view([group('r1', 'IRR', '900', '0.9'), group('r2', 'USD', '100', '0.8'), group('r3', 'USD', '30', '1')], ['IRR', 'USD'])} filters={FILTERS} unit="USD" />, { wrapper });
    expect(screen.queryByTestId('lost-production-table-IRR')).toBeNull();
    const usd = screen.getByTestId('lost-production-table-USD');
    expect(within(usd).getAllByTestId('loss-group').map((cell) => cell.dataset.amount)).toEqual(['100', '30']);
    expect((await screen.findByTestId('loss-pareto-chart')).dataset.bars).toBe('2');
  });

  it('the not-valued lines (unit null) keep their reason, never 0', () => {
    render(<LostProductionBody data={view([group('r1', 'USD', '30', '1'), group('r2', null, null, null)], ['USD', null])} filters={FILTERS} unit={null} />, { wrapper });
    const table = screen.getByTestId('lost-production-table-none');
    expect(within(table).getAllByTestId('loss-group').map((cell) => cell.dataset.key)).toEqual(['r2']);
    expect(table).toHaveTextContent('Not valued (no valuation recorded)');
    expect(within(table).getByTestId('loss-group').dataset.amount).toBe('');
  });

  it('no unit heading above the table: the unit is named in the Amount heading and the filter row', () => {
    render(<LostProductionBody data={view([group('r1', 'USD', '30', '1')], ['USD'])} filters={FILTERS} unit="USD" />, { wrapper });
    expect(screen.queryByText('USD', { selector: 'p' })).toBeNull();
  });
});
