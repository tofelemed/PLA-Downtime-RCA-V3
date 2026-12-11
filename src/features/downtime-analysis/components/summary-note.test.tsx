import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import type { CalendarBasisView, DataCoverageView } from '@/api/v2/types/reports';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { SummaryNote } = await import('./summary-note');

const wrapper = ({ children }: { children: ReactNode }) => <MemoryRouter>{children}</MemoryRouter>;
const RELIABILITY_CLAUSE = 'units and days without a plan or calendar are on calendar basis in the Downtime summary';
const OVERVIEW_CLAUSE = 'units and days without a plan or calendar are on calendar basis below';

const response = (ratio: number, missingCount: number): AnalyticsResponse<{ calculationRunIds: string[] }> => ({
  data: { calculationRunIds: ['run-1'] }, calculationRunId: null, policyVersion: null, scope: { tenantId: 'tenant-a' }, asOf: '2026-11-10T09:23:00.000Z',
  coverage: { from: '2026-10-11T02:30:00.000Z', to: '2026-11-11T02:30:00.000Z', ratio }, dataQuality: { missingCount, provisionalCount: 0 }, isProvisional: true,
});
const FULL: DataCoverageView = { periodsWithStateData: 30, scheduledSeconds: '2592000', knownSeconds: '2592000', unknownSeconds: '0', ratio: '1', periodsWithoutPlan: 0 };
const CALENDAR = { omitted: null, units: [{ unitId: 'u2' }] } as unknown as CalendarBasisView;

describe('SummaryNote calendar clause (page 17 ruling 7)', () => {
  it('calendar clause from the caller', () => {
    const { rerender } = render(<SummaryNote response={response(0.98, 1)} coverage={FULL} approvedOnly={false} calendarClause={RELIABILITY_CLAUSE} />, { wrapper });
    expect(screen.getByTestId('snapshot-incomplete')).toHaveTextContent(`Totals are incomplete: 98 % of periods calculated (1 period not calculated yet); ${RELIABILITY_CLAUSE}.`);
    rerender(<SummaryNote response={response(0.98, 1)} coverage={FULL} approvedOnly={false} calendar={CALENDAR} calendarClause={null} />);
    expect(screen.getByTestId('snapshot-incomplete')).toHaveTextContent(/^Totals are incomplete: 98 % of periods calculated \(1 period not calculated yet\)\.$/);
  });

  it("the Overview's default words unchanged", () => {
    render(<SummaryNote response={response(0.98, 1)} summary={[]} coverage={FULL} calendar={CALENDAR} approvedOnly={false} />, { wrapper });
    expect(screen.getByTestId('snapshot-incomplete')).toHaveTextContent(`98 % of periods calculated (1 period not calculated yet); ${OVERVIEW_CLAUSE}.`);
  });

  it('moved from DataCoverageNote (N5)', () => {
    const { container, rerender } = render(<SummaryNote response={response(1, 0)} coverage={FULL} approvedOnly={false} calendarClause={null} />, { wrapper });
    expect(container).toBeEmptyDOMElement();
    rerender(<SummaryNote response={response(1, 0)} coverage={{ ...FULL, periodsWithStateData: 0, unknownSeconds: null, periodsWithoutPlan: 1 }} approvedOnly={false} calendarClause={null} />);
    expect(screen.queryByTestId('data-coverage')).toBeNull();
    expect(screen.getByTestId('data-coverage-no-plan')).toHaveTextContent(/^1 period in this window: No approved plan or declared target covers this period/);
  });
});
