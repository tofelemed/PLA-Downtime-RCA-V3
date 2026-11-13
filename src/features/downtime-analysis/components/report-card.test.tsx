import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import type { CardHelpContent } from '@/features/ux-kit/card-help';
import { ReportCard } from './report-card';

const QUERY = { isLoading: false, isError: false, isSuccess: true, error: null, refetch: () => undefined };
const HELP: CardHelpContent = { sections: [{ heading: 'What it shows', text: 'Stop time per reason.' }] };
const RESPONSE: AnalyticsResponse<{ calculationRunIds: string[] }> = {
  data: { calculationRunIds: ['run-1', 'run-2'] }, calculationRunId: null, policyVersion: null, scope: { tenantId: 'tenant-a' }, asOf: '2026-11-10T20:10:00.000Z',
  coverage: { from: '2026-10-11T02:30:00.000Z', to: '2026-11-10T02:30:00.000Z', ratio: 1 }, dataQuality: { missingCount: 0, provisionalCount: 0 }, isProvisional: true,
};

/** Page 15 rulings 5–7: a title the views row repeats is for screen readers; the level path takes its place. */
describe('ReportCard titleHidden and lead', () => {
  it('hides the title from sight only; the lead stands before the status; the help keeps the title', () => {
    render(
      <ReportCard title="Downtime by reason" titleHidden testId="any" query={QUERY} response={undefined} help={HELP}
        lead={<nav aria-label="Reason level">All reasons</nav>} status={<span data-testid="status-badge">Provisional</span>}>
        <p>Figures</p>
      </ReportCard>,
    );
    const heading = screen.getByRole('heading', { level: 2, name: 'Downtime by reason' });
    expect(heading).toHaveClass('sr-only');
    expect(screen.getByRole('region', { name: 'Downtime by reason' })).toContainElement(screen.getByText('Figures'));
    const lead = screen.getByRole('navigation', { name: 'Reason level' });
    expect(lead.compareDocumentPosition(screen.getByTestId('status-badge')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole('button', { name: 'About this card: Downtime by reason' })).toBeInTheDocument();
  });

  it('a card with help shows its own badge without an ⓘ beside it (runs and coverage are in the help)', () => {
    render(<ReportCard title="Lost production by stop reason" testId="any" query={QUERY} response={RESPONSE} help={HELP}><p>Figures</p></ReportCard>);
    expect(screen.getByTestId('figure-status')).toHaveTextContent('Provisional');
    expect(screen.getByTestId('report-meta')).toHaveAttribute('data-run-count', '2');
    expect(screen.queryByRole('button', { name: /^About (Provisional|Approved) figures/ })).toBeNull();
  });

  it('a card not yet on card help keeps the ⓘ beside its badge', () => {
    render(<ReportCard title="Reliability" testId="any" query={QUERY} response={RESPONSE}><p>Figures</p></ReportCard>);
    expect(screen.getByRole('button', { name: 'About Provisional figures' })).toBeInTheDocument();
  });
});
