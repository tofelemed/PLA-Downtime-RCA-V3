import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import type { CurrencyValueView, LossValueReportView } from '@/api/v2/types/period-overview';

const fixture = vi.hoisted(() => ({ response: null as unknown }));
const ready = () => ({ data: fixture.response, isLoading: false, isError: false, error: null, refetch: () => undefined });

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ session: { tenant: { id: 'tenant-a' } } }) }));
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/event-hub/use-event-hub-env', () => ({ useEventHubEnv: () => ({ timezone: 'UTC', timezoneIsFallback: false, units: [], unitName: (id: string) => `Unit ${id}` }) }));
vi.mock('@/api/v2/queries/reports', () => ({ useReport: () => ready() }));

const { parseScope } = await import('../model/analytics-scope');
const { ReportChrome } = await import('../components/report-chrome');
const { LossValueCard } = await import('./loss-value-card');

const SCOPE = parseScope(new URLSearchParams('from=2026-10-11T00:00:00.000Z&to=2026-11-10T00:00:00.000Z'), 0);
const usd = (amount: string | null, over: Partial<CurrencyValueView> = {}): CurrencyValueView => ({ currency: 'USD', amount, nativeAmount: '0', status: amount === null ? 'unvalued' : 'valued', reasons: amount === null ? ['rate_missing'] : [], ...over });
/** a legacy snapshot priced in another currency only (stored history, owner decision 9) */
const legacy = (amount: string | null): CurrencyValueView => ({ currency: 'EUR', amount, nativeAmount: '0', status: 'valued', reasons: [] });
const group = (key: string, currencies: CurrencyValueView[]) => ({ key, currencies, unvalued: [] });

function respond(data: Partial<LossValueReportView>, isProvisional = false) {
  const groups = data.groups ?? [group('u1', [usd('1500')]), group('u2', [usd('2000')])];
  fixture.response = {
    data: { label: 'Commercial opportunity (contribution margin)', valuationStatus: 'approved', groups, total: group('total', [usd('3500')]), components: null, calculationRunIds: ['run-1'], ...data },
    isProvisional,
    coverage: { from: '', to: '', ratio: 1 },
  };
}

const onReports = (node: ReactNode, approvedOnly = true) => render(<MemoryRouter><ReportChrome approvedOnly={approvedOnly}>{node}</ReportChrome></MemoryRouter>);
const card = () => screen.getByTestId('report-loss-value');
/** each heading's accessible name: a split heading (two lines, UI review 7.1) keeps its one-line wording as its name */
const headers = () => within(card()).getAllByRole('columnheader').map((cell) => cell.getAttribute('aria-label') ?? cell.textContent);
const row = (key: string) => within(card()).getAllByTestId('report-value-row').find((el) => el.dataset.key === key)?.closest('tr') as HTMLElement;

describe('Loss value card (page 7 rulings 4–11, every host)', () => {
  it('heading names the currency, and the view when given', () => {
    respond({});
    const { unmount } = onReports(<LossValueCard scope={SCOPE} viewLabel="Contribution margin" />);
    expect(headers()).toEqual(['Unit', 'Value (USD) · Contribution margin']);
    const value = within(card()).getByRole('columnheader', { name: 'Value (USD) · Contribution margin' });
    expect(within(value).getByText('Value (USD)')).toHaveClass('block');
    expect(within(value).getByText('Contribution margin')).toHaveClass('block', 'normal-case', 'text-muted-foreground');
    for (const cell of within(card()).getAllByRole('cell')) expect(cell.textContent).not.toMatch(/USD$/);
    expect(within(row('u1')).getByText('1,500.00')).toBeInTheDocument();
    unmount();
    onReports(<LossValueCard scope={SCOPE} />);
    expect(headers()).toEqual(['Unit', 'Value (USD)']);
  });

  it('missing value reads Not valued with the reason, without the currency', () => {
    respond({ groups: [group('u1', [usd(null)]), group('u2', [usd('2000')])], total: group('total', [usd(null, { status: 'mixed' })]) });
    onReports(<LossValueCard scope={SCOPE} />);
    expect(row('u1')).toHaveTextContent('Not valued (No approved valuation rate)');
    expect(card()).not.toHaveTextContent('Not valued in USD');
  });

  it('no USD entry: the USD column reads — and another currency is never shown (USD only)', () => {
    respond({ groups: [group('u1', [legacy('900000')]), group('u2', [legacy('100000')])], total: group('total', [legacy('1000000')]) });
    onReports(<LossValueCard scope={SCOPE} />);
    expect(headers()).toEqual(['Unit', 'Value (USD)']);
    expect(row('u1')).toHaveTextContent('—');
    expect(card()).not.toHaveTextContent('900,000');
  });

  it('rows are ranked by value, largest first, unvalued last; the table keeps the figure near its name (UI review 7.5, 7.6)', () => {
    respond({ groups: [group('u1', [usd('1500')]), group('u3', [usd(null)]), group('u2', [usd('2000')])] });
    onReports(<LossValueCard scope={SCOPE} />);
    expect(within(card()).getAllByTestId('report-value-row').map((el) => el.dataset.key)).toEqual(['u2', 'u1', 'u3']);
    expect(within(card()).getByRole('table').closest('.max-w-3xl')).not.toBeNull();
  });

  it('total is the footer with the server figure', () => {
    respond({});
    const { unmount } = onReports(<LossValueCard scope={SCOPE} />);
    const total = within(card()).getByTestId('report-value-total');
    expect(total.tagName).toBe('TR');
    expect(total.closest('tfoot')).not.toBeNull();
    expect(within(total).getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['Total (2 units)', '3,500.00']);
    unmount();
    respond({ groups: [group('u1', [usd('3500')])] });
    onReports(<LossValueCard scope={SCOPE} />);
    expect(within(card()).queryByTestId('report-value-total')).toBeNull();
  });

  it('rows and total carry the valuation flags', () => {
    respond({ groups: [group('u1', [usd('1500', { status: 'mixed' })]), group('u2', [usd('2000', { fxProvisional: true })])], total: group('total', [usd('3500', { status: 'mixed', fxProvisional: true })]) });
    onReports(<LossValueCard scope={SCOPE} />);
    expect(row('u1')).toHaveTextContent('partly valued');
    expect(within(row('u2')).getByTestId('fx-provisional-mark')).toHaveTextContent('provisional rate');
    const total = within(card()).getByTestId('report-value-total');
    expect(total).toHaveTextContent('partly valued');
    expect(within(total).getByTestId('fx-provisional-mark')).toHaveTextContent('provisional rate');
  });

  it('Not valued is a warning status badge beside the title', () => {
    respond({ groups: [group('u1', [usd(null)]), group('u2', [usd(null)])], total: group('total', [usd(null)]) });
    onReports(<LossValueCard scope={SCOPE} />);
    const badge = within(card()).getByTestId('report-value-not-valued');
    expect(badge).toHaveAttribute('data-tone', 'warning');
    expect(badge.querySelector('svg')).not.toBeNull();
    expect(badge).toHaveTextContent(/^Not valued$/);
    expect(badge.parentElement).toBe(within(card()).getByRole('heading', { level: 2 }).parentElement);
  });

  it('Provisional follows valuationStatus', () => {
    respond({ valuationStatus: 'approved' }, true);
    const { unmount } = onReports(<LossValueCard scope={SCOPE} />, false);
    expect(within(card()).queryByTestId('provisional-mark')).toBeNull();
    unmount();
    respond({ valuationStatus: 'provisional' }, false);
    onReports(<LossValueCard scope={SCOPE} />, false);
    expect(within(card()).getAllByTestId('provisional-mark')).toHaveLength(1);
  });

  it('titleHidden: the h2 is sr-only and reads Loss value · <view>', () => {
    respond({});
    const { unmount } = onReports(<LossValueCard scope={SCOPE} titleHidden viewLabel="Standard cost" metric="standard_cost" ledgerInTitle={false} />);
    const heading = within(card()).getByRole('heading', { level: 2 });
    expect(heading).toHaveClass('sr-only');
    expect(heading).toHaveTextContent(/^Loss value · Standard cost$/);
    unmount();
    onReports(<LossValueCard scope={SCOPE} />);
    expect(within(card()).getByRole('heading', { level: 2 })).not.toHaveClass('sr-only');
    expect(within(card()).getByRole('heading', { level: 2 })).toHaveTextContent('Loss value · Commercial opportunity (contribution margin) · plan');
  });

  it('unit names link only when unitLink is given', () => {
    respond({});
    const { unmount } = onReports(<LossValueCard scope={SCOPE} unitLink={(key) => `/pla-analytics/losses?units=${key}`} />);
    expect(within(row('u1')).getByRole('link', { name: 'Unit u1' })).toHaveAttribute('href', '/pla-analytics/losses?units=u1');
    unmount();
    onReports(<LossValueCard scope={SCOPE} />);
    expect(within(row('u1')).queryByRole('link')).toBeNull();
    expect(row('u1')).toHaveTextContent('Unit u1');
  });
});
