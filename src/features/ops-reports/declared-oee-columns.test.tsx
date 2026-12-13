import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import type { MonthlyScorecardView, RateLossView } from '@/api/v2/types/ops-reports';
import type { KpiAggregateView } from '@/api/v2/types/reports';

const kpi = (metric: string, value: string): KpiAggregateView => ({ metric, numerator: null, denominator: null, value, unit: 'ratio', quality: 'ok', reason: null, rows: 1, missing: 0 });
const OEE = [kpi('availability', '0.9'), kpi('performance', '0.95'), kpi('quality', '0.98'), kpi('oee', '0.84')];
const READINGS = { declaredUnitIds: ['unit-1'], readingsLabel: 'from declared production' };
const world = vi.hoisted(() => ({ scorecard: null as unknown, rate: null as unknown }));
const ready = (data: unknown) => ({ data: { data, isProvisional: false, coverage: { from: '', to: '', ratio: 1 } }, isLoading: false, isError: false, error: null, refetch: () => undefined });

vi.mock('@/features/pla-analytics/reports/use-declared-capacity', () => ({ useDeclaredCapacity: () => ({ declared: true, loading: false }) }));
vi.mock('@/api/v2/queries/plant-clock', async () => (await import('@/test/plant-clock-view')).plantClockModuleMock());
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ session: { tenant: { id: 'tenant-a' } } }) }));
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));
vi.mock('@/features/auth/use-capabilities', () => ({ useCapabilities: () => ({ canViewMoney: false }) }));
vi.mock('@/features/event-hub/use-event-hub-env', () => ({ useEventHubEnv: () => ({ timezone: 'UTC', unitName: () => 'Extruder1' }) }));
vi.mock('./components/report-export-bar', () => ({ ReportExportBar: () => null }));
vi.mock('./components/loss-breakdown-cards', () => ({ LossBreakdownCards: () => null }));
vi.mock('@/api/v2/queries/ops-reports', () => ({
  useMonthlyScorecard: () => ready(world.scorecard),
  useRateLoss: () => ready(world.rate),
}));

const { parseScope } = await import('@/features/pla-analytics/model/analytics-scope');
const { ReportChrome } = await import('@/features/pla-analytics/components/report-chrome');
const { MonthlyScorecardReport } = await import('./scorecard/monthly-scorecard-report');
const { RateLossReport } = await import('./rate/rate-loss-report');

const SCOPE = parseScope(new URLSearchParams('from=2026-10-17T00:00:00.000Z&to=2026-10-19T00:00:00.000Z&approved=1'), 0);
const onReports = (node: ReactNode) => render(<MemoryRouter><ReportChrome approvedOnly>{node}</ReportChrome></MemoryRouter>);
const scorecard = (extra: Partial<MonthlyScorecardView> = {}): MonthlyScorecardView => ({ months: [{ month: '2026-10', oee: OEE, output: [], lossValue: [] }], valueMetric: 'margin', calculationRunIds: [], ...extra });
const rate = (extra: Partial<RateLossView> = {}): RateLossView => ({ months: [{ month: '2026-10', equivalentDowntime: kpi('downtime_equivalent', '600'), performance: kpi('performance', '0.95') }], total: { equivalentDowntime: kpi('downtime_equivalent', '600'), performance: kpi('performance', '0.95') }, calculationRunIds: [], ...extra });
const headers = () => within(screen.getByRole('table')).getAllByRole('columnheader').map((cell) => cell.textContent);

/** Owner decisions 2026-12-08 and 2026-12-12: a declared unit shows OEE from declared production on the scorecard and rate report. */
describe('declared plant: OEE columns from declared production', () => {
  afterEach(cleanup);

  it('scorecard shows the server’s OEE columns with the readings label; capacity columns stay out', () => {
    world.scorecard = scorecard(READINGS);
    onReports(<MonthlyScorecardReport scope={SCOPE} dayStart="00:00" />);
    expect(headers()).toEqual(['Month', 'OEE', 'Availability', 'Performance', 'Quality', 'Plan attainment']);
    expect(screen.getByTestId('oee-readings-label')).toHaveAccessibleName(/^OEE from declared production for Extruder1/);
    expect(screen.getByTestId('capacity-unavailable')).toHaveAccessibleName(/^Utilisation and Capacity lost · Not available/);
    const aside = screen.getByTestId('card-title-aside');
    expect(aside).toContainElement(screen.getByTestId('oee-readings-label'));
    expect(aside).toContainElement(screen.getByTestId('capacity-unavailable'));
  });

  it('scorecard keeps OEE out when the server gives no readings label', () => {
    world.scorecard = scorecard();
    onReports(<MonthlyScorecardReport scope={SCOPE} dayStart="00:00" />);
    expect(headers()).toEqual(['Month', 'Plan attainment']);
    expect(screen.queryByTestId('oee-readings-label')).toBeNull();
    expect(screen.getByTestId('capacity-unavailable')).toHaveAccessibleName(/^OEE, Availability, Performance, Quality, Utilisation and Capacity lost/);
  });

  it('rate report shows Performance with the readings label', () => {
    world.rate = rate(READINGS);
    onReports(<RateLossReport scope={SCOPE} />);
    expect(headers()).toEqual(['Month', 'Equivalent downtime', 'Performance']);
    expect(within(screen.getByTestId('rate-loss-total')).getAllByRole('cell')).toHaveLength(3);
    expect(screen.getByTestId('rate-loss-total')).toHaveTextContent(/^Total/);
    expect(screen.getByTestId('oee-readings-label')).toBeInTheDocument();
    expect(screen.queryByTestId('capacity-unavailable')).toBeNull();
  });

  it('rate report keeps Performance out when the server gives no readings label', () => {
    world.rate = rate();
    onReports(<RateLossReport scope={SCOPE} />);
    expect(headers()).toEqual(['Month', 'Equivalent downtime']);
    expect(screen.queryByTestId('oee-readings-label')).toBeNull();
    expect(screen.getByTestId('capacity-unavailable')).toHaveAccessibleName(/^Performance · Not available/);
    expect(within(screen.getByTestId('rate-loss-total')).getAllByRole('cell')).toHaveLength(2);
  });
});
