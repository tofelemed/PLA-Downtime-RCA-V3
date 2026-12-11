import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { AnalyticsResponse } from '@/api/v2/types/envelopes';
import { SnapshotStatus } from './snapshot-status';

const response = (ratio: number, missingCount: number): AnalyticsResponse<{ calculationRunIds: string[] }> => ({
  data: { calculationRunIds: ['run-1'] },
  asOf: '2026-10-24T02:30:00.000Z',
  calculationRunId: null,
  policyVersion: null,
  scope: { tenantId: 'tenant-a' },
  coverage: { from: '2026-10-17T02:30:00.000Z', to: '2026-10-24T02:30:00.000Z', ratio },
  dataQuality: { missingCount, provisionalCount: 0 },
  isProvisional: false,
});

const EXTRA = '4 slices left out (target or actual unknown)';

describe('SnapshotStatus: the one warning note (T8) and a card\'s own clause (page 4 ruling 7)', () => {
  it('joins the card\'s clause to the coverage with "; "', () => {
    render(<SnapshotStatus response={response(0.98, 3)} extra={EXTRA} />);
    expect(screen.getByTestId('snapshot-incomplete')).toHaveTextContent('Totals are incomplete: 98 % of periods calculated (3 periods not calculated yet); 4 slices left out (target or actual unknown).');
  });

  it('shows the clause alone when the coverage is complete', () => {
    render(<SnapshotStatus response={response(1, 0)} extra={EXTRA} approvedOnly />);
    expect(screen.getByTestId('snapshot-incomplete')).toHaveTextContent(/^Totals are incomplete: 4 slices left out \(target or actual unknown\)\.$/);
  });

  it('without a clause the note is as before', () => {
    render(<SnapshotStatus response={response(0.98, 3)} approvedOnly />);
    expect(screen.getByTestId('snapshot-incomplete')).toHaveTextContent(/^Totals are incomplete: 98 % of periods approved \(3 periods not approved yet\)\.$/);
  });

  it('a window without any period says so, never "0 % of periods approved" (owner, 11 Dec 2026)', () => {
    render(<SnapshotStatus response={response(0, 0)} approvedOnly />);
    expect(screen.getByTestId('snapshot-incomplete')).toHaveTextContent(/^Totals are incomplete: no accounting period exists on these dates yet\.$/);
  });

  it('says nothing when the figures are complete and the card adds nothing', () => {
    const { container } = render(<SnapshotStatus response={response(1, 0)} extra={null} />);
    expect(container).toBeEmptyDOMElement();
  });
});
