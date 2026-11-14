import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReliabilityTrendView } from '@/api/v2/types/ops-reports';
import type { KpiAggregateView } from '@/api/v2/types/reports';
import { AnalysisSnapshotContext } from '@/features/analysis-navigation/analysis-snapshot-context';
import { ReportChrome } from '@/features/pla-analytics/components/report-chrome';

const kpi = (metric: string, value: string | null): KpiAggregateView => ({ metric, numerator: null, denominator: null, value, unit: 'seconds', quality: 'ok', reason: null, rows: 1, missing: 0 });
const row = (mtbf: string | null) => ({ unitId: 'u1', assetId: null, label: null, exposureSeconds: null, failures: null, mtbf: kpi('mtbf', mtbf), meanDowntimeToRestore: kpi('mean_downtime_to_restore', '600'), mttr: kpi('mttr', null) });

const data: ReliabilityTrendView = {
  months: ['2027-01', '2027-02'],
  units: [{ unitId: 'u1', assetId: null, label: null, fallingMtbf: true, months: [{ month: '2027-01', row: row('7200') }, { month: '2027-02', row: row('3600') }] }],
  assets: [],
  total: { fallingMtbf: false, months: [] },
  failureDefinition: 'A failure is …',
  calculationRunIds: [],
};

vi.mock('../components/report-export-bar', () => ({ ReportExportBar: () => null }));
vi.mock('@/features/event-hub/use-event-hub-env', () => ({ useEventHubEnv: () => ({ timezone: 'UTC', unitName: () => 'Reactor 1' }) }));
vi.mock('@/api/v2/queries/ops-reports', () => ({
  useReliabilityTrend: () => ({ data: { data, isProvisional: false }, isLoading: false, isError: false, error: null, refetch: () => undefined }),
}));

const { ReliabilityTrendReport } = await import('./reliability-trend-report');

describe('ReliabilityTrendReport (R6)', () => {
  it('shows each month of the unit and flags a falling MTBF', () => {
    render(<ReliabilityTrendReport scope={{ unitIds: [], from: '', to: '', approvedOnly: true } as unknown as Parameters<typeof ReliabilityTrendReport>[0]['scope']} />);
    expect(screen.getByText('MTBF falling')).toBeInTheDocument();
    expect(screen.getAllByTestId('reliability-series')[0]).toHaveTextContent('Reactor 1');
  });

  it('on Reports the failure definition is in the help of the MTBF card, not under its title (page 40 ruling 13)', async () => {
    render(
      <AnalysisSnapshotContext.Provider value={{ scopeLabel: 'All units', timezone: 'UTC', timezoneIsFallback: false }}>
        <ReportChrome approvedOnly ownEmpty>
          <ReliabilityTrendReport scope={{ unitIds: [], from: '', to: '', approvedOnly: true } as unknown as Parameters<typeof ReliabilityTrendReport>[0]['scope']} />
        </ReportChrome>
      </AnalysisSnapshotContext.Provider>,
    );
    expect(screen.queryByText('A failure is …')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'About this card: MTBF by month' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('A failure is …');
    expect(dialog).toHaveTextContent('MTBF fell in each of the last three months');
    expect(dialog).toHaveTextContent('Reliability (MTBF/MTTR)');
  });
});
