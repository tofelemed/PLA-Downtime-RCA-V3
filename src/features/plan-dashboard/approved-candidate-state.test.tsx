import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { CandidateView, RevisionLifecycle } from '@/api/v2/types/reconciliation';

vi.mock('@/contexts/AuthContext', async () => (await import('@/test/acting-user')).authContextMock());
vi.mock('@/contexts/PlantSelectionContext', () => ({ usePlantSelection: () => ({ selection: null }) }));

const { CandidateRow } = await import('./editor/candidate-row');
const { candidateStateLabel } = await import('./model/display');
const { lossLinesHelp } = await import('./model/period-card-help');

/** A declared line of a certified day (HDPE-TRAIN 28 / 29 Oct): approved with no line decision, so the server says "proposed". */
const CANDIDATE: CandidateView = {
  lossLineId: 'l1', autoKey: 'k1', sliceId: 's1', kind: 'availability', quantity: '16.333', basis: 'declared',
  reasonCodeId: null, impactCodeId: null, causeEventId: 'event-1', state: 'proposed', effectiveQuantity: '16.333',
};
const wrap = (node: ReactNode) =>
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, enabled: false } } })}><MemoryRouter>{node}</MemoryRouter></QueryClientProvider>);
const row = (candidate: CandidateView, lifecycle: RevisionLifecycle) =>
  wrap(<CandidateRow candidate={candidate} lifecycle={lifecycle} uom="t" saved={null} decision={null} setDraft={() => undefined} issues={[]} readOnly timezone="UTC" />);

describe('candidate state on a settled revision (known items, lane C)', () => {
  it('an undecided candidate of an approved revision reads "Approved as calculated"; open revisions keep "Proposed"', () => {
    expect(candidateStateLabel('proposed', 'approved')).toBe('Approved as calculated');
    expect(candidateStateLabel('proposed', 'draft')).toBe('Proposed');
    expect(candidateStateLabel('proposed', 'in_review')).toBe('Proposed');
    expect(candidateStateLabel('accepted', 'approved')).toBe('Accepted');
    expect(candidateStateLabel('rejected', 'approved')).toBe('Rejected');
  });

  it('the row of an approved revision shows the settled state', () => {
    row(CANDIDATE, 'approved');
    expect(screen.getByTestId('candidate-state')).toHaveTextContent('Approved as calculated');
  });

  it('the row of a revision in review still shows "Proposed"', () => {
    row(CANDIDATE, 'in_review');
    expect(screen.getByTestId('candidate-state')).toHaveTextContent('Proposed');
  });

  it('the loss lines help names the settled state', () => {
    const terms = lossLinesHelp().sections.flatMap((section) => section.terms ?? []).map((t) => t.term);
    expect(terms).toContain('Approved as calculated');
  });
});
