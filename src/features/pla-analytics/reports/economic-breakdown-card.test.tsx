import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import type { EconomicComponentGroupView } from '@/api/v2/types/period-overview';

const fixture = vi.hoisted(() => ({ response: null as unknown }));
const ready = () => ({ data: fixture.response, isLoading: false, isError: false, error: null, refetch: () => undefined });

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ session: { tenant: { id: 'tenant-a' } } }) }));
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/event-hub/use-event-hub-env', () => ({ useEventHubEnv: () => ({ timezone: 'UTC', timezoneIsFallback: false, units: [], unitName: (id: string) => id }) }));
vi.mock('@/api/v2/queries/reports', () => ({ useReport: () => ready() }));

const { parseScope } = await import('../model/analytics-scope');
const { ReportChrome } = await import('../components/report-chrome');
const { EconomicBreakdownCard } = await import('./economic-breakdown-card');

const SCOPE = parseScope(new URLSearchParams('from=2026-10-11T00:00:00.000Z&to=2026-11-10T00:00:00.000Z'), 0);
const part = (key: string, amount: string): EconomicComponentGroupView => ({ key, currencies: [{ currency: 'USD', amount, status: 'valued', fxProvisional: false, reasons: [], lines: 1 }], quantities: [{ uom: 't', quantity: '1' }] });
const PARTS = [part('lost_contribution', '12400'), part('rework_cost', '300')];

function respond(components: EconomicComponentGroupView[], valuationStatus: 'approved' | 'provisional' = 'approved', isProvisional = true) {
  const total = { key: 'total', currencies: [{ currency: 'USD', amount: '12700', nativeAmount: '0', status: 'valued', fxProvisional: false, reasons: [] }], unvalued: [] };
  fixture.response = { data: { label: 'Economic impact', valuationStatus, groups: [], total, components, calculationRunIds: ['run-1'] }, isProvisional, coverage: { from: '', to: '', ratio: 1 } };
}

const onReports = (node: ReactNode, approvedOnly = true) => render(<MemoryRouter><ReportChrome approvedOnly={approvedOnly}>{node}</ReportChrome></MemoryRouter>);
const card = () => screen.getByTestId('report-economic-breakdown');

describe('Economic impact card (page 7 rulings 9, 12, 13, 17, every host)', () => {
  it('Reports keeps its visible title and gets the server total as the footer', () => {
    respond(PARTS);
    onReports(<EconomicBreakdownCard scope={SCOPE} />);
    expect(within(card()).getByRole('heading', { level: 2 })).not.toHaveClass('sr-only');
    expect(within(card()).getByTestId('breakdown-total')).toHaveTextContent('Total (2 components)12,700.00');
    expect(within(card()).queryByRole('link')).toBeNull();
  });

  it('Provisional follows valuationStatus', () => {
    respond(PARTS, 'approved', true);
    const { unmount } = onReports(<EconomicBreakdownCard scope={SCOPE} />, false);
    expect(within(card()).queryByTestId('provisional-mark')).toBeNull();
    unmount();
    respond(PARTS, 'provisional', false);
    onReports(<EconomicBreakdownCard scope={SCOPE} />, false);
    expect(within(card()).getAllByTestId('provisional-mark')).toHaveLength(1);
  });

  it('the empty text names what is missing, without a guess', () => {
    respond([]);
    render(<MemoryRouter><EconomicBreakdownCard scope={SCOPE} /></MemoryRouter>);
    expect(screen.getByText('No economic value in these periods.')).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent('may have no economic view');
  });

  it('titleHidden, the view in the heading and the part links are opt-in', () => {
    respond(PARTS);
    onReports(<EconomicBreakdownCard scope={SCOPE} ledgerInTitle={false} titleHidden viewLabel="Economic impact" componentLink={(key) => (key === 'rework_cost' ? '/pla-analytics/reconciliation?periods=quality' : null)} />);
    expect(within(card()).getByRole('heading', { level: 2 })).toHaveClass('sr-only');
    expect(within(card()).getByRole('heading', { level: 2 })).toHaveTextContent(/^Economic impact by component$/);
    expect(within(card()).getByRole('columnheader', { name: 'Value (USD) · Economic impact' })).toBeInTheDocument();
    expect(within(card()).getByRole('link', { name: 'Rework cost' })).toBeInTheDocument();
  });
});
