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

  it('QA N2: no USD value (legacy IRR and lines without a value): the not-valued lines with their reasons, never the IRR table', () => {
    const notValued: LossTreeGroupView = { ...group('r2', null as unknown as string, null, null), reasons: ['not_valued'] };
    const data = view([group('r1', 'IRR', '900', '1'), notValued], ['IRR']);
    data.totals.push({ unit: null, amount: null, lines: 1, groups: 1, status: 'unvalued', fxProvisional: false, reasons: ['not_valued'] });
    render(<LostProductionBody data={data} filters={FILTERS} />, { wrapper });
    expect(screen.queryByTestId('lost-production-table-IRR')).toBeNull();
    const table = screen.getByTestId('lost-production-table-none');
    expect(within(table).getAllByTestId('loss-group').map((cell) => cell.dataset.key)).toEqual(['r2']);
    expect(table).toHaveTextContent('Not valued (no valuation recorded)');
    expect(screen.queryByText('900')).toBeNull();
  });

  it('QA N2: USD and not-valued lines side by side, each table named in words', () => {
    const notValued: LossTreeGroupView = { ...group('r2', null as unknown as string, null, null), reasons: ['not_valued'] };
    render(<LostProductionBody data={view([group('r1', 'USD', '30', '1'), notValued], ['USD', null as unknown as string])} filters={FILTERS} />, { wrapper });
    expect(screen.getByTestId('lost-production-table-USD')).toBeInTheDocument();
    expect(screen.getByTestId('lost-production-table-none')).toBeInTheDocument();
    expect(screen.getByText('Not valued', { selector: 'p' })).toBeInTheDocument();
  });

  it('a single unit shows no unit heading; an unvalued group keeps an empty amount, not 0', () => {
    render(<LostProductionBody data={view([group('r1', 'USD', null, null)], ['USD'])} filters={FILTERS} />, { wrapper });
    expect(screen.queryByText('USD', { selector: 'p' })).toBeNull();
    expect(screen.getByTestId('loss-group').dataset.amount).toBe('');
  });
});
