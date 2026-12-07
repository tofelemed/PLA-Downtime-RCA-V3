import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import type { LossTreeGroupView, LossTreeView } from '@/api/v2/types/pla-analytics';
import { MemoryRouter } from 'react-router-dom';
import { parseFilters } from '../model/downtime-filters';
import { LostProductionBody } from './lost-production-pareto';

const group = (key: string, unit: string, amount: string | null, cumulativeShare: string | null): LossTreeGroupView => ({
  key, label: `${key.toUpperCase()} name`, unit, amount, share: null, cumulativeShare, lines: 1, status: amount === null ? 'unvalued' : 'valued', fxProvisional: false, reasons: [],
});

const view = (groups: LossTreeGroupView[], units: string[]): LossTreeView => ({
  groupBy: 'reason', metric: 'margin', view: 'contribution_margin', defaultView: false, valuationStatus: 'approved', approvedPeriods: 1, periods: 1, ledger: 'plan', basis: 'b', groups, truncated: 0, calculationRunIds: [],
  totals: units.map((unit) => ({ unit, amount: null, lines: 1, groups: 1, status: 'valued', fxProvisional: false, reasons: [] })),
});

const FILTERS = parseFilters(new URLSearchParams('window=30d&units=u1'), Date.parse('2026-11-10T00:00:00.000Z'));
const wrapper = ({ children }: { children: ReactNode }) => <MemoryRouter>{children}</MemoryRouter>;

describe('LostProductionBody (FE-08)', () => {
  it('QA N2: the value view shows US dollars only, one table', () => {
    render(<LostProductionBody data={view([group('r1', 'IRR', '900', '0.9'), group('r2', 'IRR', '100', '1'), group('r1', 'USD', '30', '1')], ['IRR', 'USD'])} filters={FILTERS} />, { wrapper });
    expect(screen.queryByTestId('lost-production-table-IRR')).toBeNull();
    const usd = screen.getByTestId('lost-production-table-USD');
    expect(within(usd).getAllByTestId('loss-group').map((cell) => cell.dataset.amount)).toEqual(['30']);
    expect(screen.queryByText('USD', { selector: 'p' })).toBeNull();
  });

  it('QA N2: a legacy scope with amounts only in IRR shows no IRR table (USD only, owner decision 9)', () => {
    render(<LostProductionBody data={view([group('r1', 'IRR', '900', '1')], ['IRR'])} filters={FILTERS} />, { wrapper });
    expect(screen.queryByTestId('lost-production-table-IRR')).toBeNull();
    expect(screen.queryByText('900')).toBeNull();
  });

  it('a single unit shows no unit heading; an unvalued group keeps an empty amount, not 0', () => {
    render(<LostProductionBody data={view([group('r1', 'USD', null, null)], ['USD'])} filters={FILTERS} />, { wrapper });
    expect(screen.queryByText('USD', { selector: 'p' })).toBeNull();
    expect(screen.getByTestId('loss-group').dataset.amount).toBe('');
  });
});
