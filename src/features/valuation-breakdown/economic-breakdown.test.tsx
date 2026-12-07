import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import type { EconomicComponentGroupView, LossValueGroupView } from '@/api/v2/types/period-overview';
import { breakdownFigure, breakdownRows, breakdownStatus } from './breakdown-model';
import { EconomicBreakdownTable } from './economic-breakdown-table';

const value = (currency: string, amount: string | null, over: Record<string, unknown> = {}) => ({
  currency,
  amount,
  status: 'valued' as const,
  fxProvisional: false,
  reasons: [],
  lines: 1,
  ...over,
});

const GROUPS: EconomicComponentGroupView[] = [
  { key: 'rework_cost', currencies: [value('IRR', '360000000'), value('USD', '600')], quantities: [{ uom: 't', quantity: '10' }] },
  {
    key: 'displaced_contribution',
    currencies: [value('IRR', null, { status: 'mixed', reasons: ['fx_rate_missing'] }), value('USD', '3000', { fxProvisional: true, reasons: ['fx_rate_provisional'] })],
    quantities: [{ uom: 't', quantity: '10' }],
  },
  { key: 'unvalued', currencies: [value('USD', null, { status: 'unvalued', reasons: ['demand_status_missing'] })], quantities: [{ uom: 't', quantity: '4' }] },
];

describe('VA-04 economic breakdown (display only: the server sums)', () => {
  it('rows keep the server order with their US dollar entry; null amounts say why', () => {
    const rows = breakdownRows(GROUPS, 'USD');
    expect(rows.map((r) => [r.key, r.label, r.value?.amount ?? null])).toEqual([
      ['rework_cost', 'Rework cost', '600'],
      ['displaced_contribution', 'Displaced output at a sold-out unit', '3000'],
      ['unvalued', 'Not valued', null],
    ]);
    expect(breakdownFigure(rows[0])).toBe('600.00');
    expect(breakdownFigure({ key: 'displaced_contribution', value: value('USD', null) })).toBe('Not valued');
    expect(breakdownFigure(rows[2])).toBe('—');
    expect(breakdownFigure({ key: 'rework_cost', value: null })).toBe('—');
    expect(breakdownStatus(rows[1].value)).toBe('provisional FX rate');
    expect(breakdownStatus(value('USD', null, { status: 'mixed' }))).toBe('partly valued');
  });

  it('renders US dollars only: a stored IRR entry is never shown, and an IRR-only part reads — (owner decision 9)', () => {
    const legacyOnly: EconomicComponentGroupView = { key: 'rework_cost', currencies: [value('IRR', '360000000')], quantities: [] };
    const { unmount } = render(<EconomicBreakdownTable components={GROUPS} caption="Breakdown" />);
    const usdRow = screen.getAllByTestId('breakdown-row').find((el) => el.dataset.key === 'rework_cost')?.closest('tr');
    expect(usdRow && within(usdRow).getByText('600.00')).toBeTruthy();
    expect(screen.getByText('Value (USD)')).toBeTruthy();
    expect(screen.queryByText('360,000,000')).toBeNull();
    unmount();
    render(<EconomicBreakdownTable components={[legacyOnly]} caption="Breakdown" />);
    expect(screen.getByText('Value (USD)')).toBeTruthy();
    expect(within(rowOf('rework_cost')).getAllByRole('cell')[1]).toHaveTextContent(/^—$/);
    expect(screen.queryByText(/360,000,000/)).toBeNull();
  });

  it('says so when there is nothing to break down', () => {
    render(<EconomicBreakdownTable components={[]} caption="Breakdown" />);
    expect(screen.getByText(/No economic value to break down/)).toBeTruthy();
  });
});

const total = (amount: string | null, over: Record<string, unknown> = {}): LossValueGroupView => ({
  key: 'total',
  currencies: [{ currency: 'USD', amount, nativeAmount: '0', status: 'mixed', fxProvisional: true, reasons: ['fx_rate_provisional'], ...over }],
  unvalued: [],
});
const rowOf = (key: string) => screen.getAllByTestId('breakdown-row').find((el) => el.dataset.key === key)?.closest('tr') as HTMLElement;
/** each heading's accessible name: a split heading (two lines, UI review 7.1) keeps its one-line wording as its name */
const headers = () => screen.getAllByRole('columnheader').map((cell) => cell.getAttribute('aria-label') ?? cell.textContent);

describe('page 7 economic table (rulings 12, 13, 14)', () => {
  it('figure only under Value (USD)', () => {
    const { unmount } = render(<EconomicBreakdownTable components={GROUPS} caption="Breakdown" />);
    expect(within(rowOf('rework_cost')).getByText('600.00')).toBeInTheDocument();
    expect(rowOf('rework_cost')).not.toHaveTextContent('USD');
    expect(headers()[1]).toBe('Value (USD)');
    unmount();
    render(<EconomicBreakdownTable components={GROUPS} caption="Breakdown" viewLabel="Economic impact" />);
    expect(headers()[1]).toBe('Value (USD) · Economic impact');
    expect(within(screen.getAllByRole('columnheader')[1]).getByText('Economic impact')).toHaveClass('block', 'normal-case');
  });

  it('a part with a missing value reads Not valued, with the reason once', () => {
    const notUsd: EconomicComponentGroupView = { key: 'displaced_contribution', currencies: [value('USD', null, { status: 'mixed', reasons: ['currency_not_usd'] })], quantities: [] };
    render(<EconomicBreakdownTable components={[notUsd, GROUPS[0]]} caption="Breakdown" />);
    const cells = within(rowOf('displaced_contribution')).getAllByRole('cell');
    expect(cells[1]).toHaveTextContent(/^Not valued$/);
    expect(cells[3].textContent?.match(/Priced in a currency other than USD/g)).toHaveLength(1);
  });

  it('the Not valued row shows —', () => {
    render(<EconomicBreakdownTable components={GROUPS} caption="Breakdown" />);
    const cells = within(rowOf('unvalued')).getAllByRole('cell');
    expect(cells[1]).toHaveTextContent(/^—$/);
    expect(cells[3]).toHaveTextContent('No approved demand status');
  });

  it('total footer when given and two or more rows', () => {
    const { unmount } = render(<EconomicBreakdownTable components={GROUPS} caption="Breakdown" total={total('3600')} />);
    const footer = screen.getByTestId('breakdown-total');
    expect(footer.closest('tfoot')).not.toBeNull();
    const cells = within(footer).getAllByRole('cell');
    expect(cells.map((cell) => cell.textContent)).toEqual(['Total (3 components)', '3,600.00', '', 'partly valued · provisional FX rate']);
    unmount();
    const one = render(<EconomicBreakdownTable components={[GROUPS[0]]} caption="Breakdown" total={total('600')} />);
    expect(screen.queryByTestId('breakdown-total')).toBeNull();
    one.unmount();
    render(<EconomicBreakdownTable components={GROUPS} caption="Breakdown" />);
    expect(screen.queryByTestId('breakdown-total')).toBeNull();
  });

  it('rowLink renders the label as a link', () => {
    const rowLink = (key: string) => (key === 'rework_cost' ? '/pla-analytics/reconciliation?periods=quality' : null);
    const { unmount } = render(<MemoryRouter><EconomicBreakdownTable components={GROUPS} caption="Breakdown" rowLink={rowLink} /></MemoryRouter>);
    expect(within(rowOf('rework_cost')).getByRole('link', { name: 'Rework cost' })).toHaveAttribute('href', '/pla-analytics/reconciliation?periods=quality');
    expect(within(rowOf('unvalued')).queryByRole('link')).toBeNull();
    unmount();
    render(<EconomicBreakdownTable components={GROUPS} caption="Breakdown" />);
    expect(screen.queryByRole('link')).toBeNull();
  });
});
