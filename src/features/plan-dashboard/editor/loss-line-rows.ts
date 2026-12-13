import type { CandidateView, ReconciliationLineView, ReconciliationView } from '@/api/v2/types/reconciliation';
import type { CandidateDecision, DraftState, ManualDraft } from '../model/draft-lines';
import type { WorkflowIssue } from '../model/workflow-errors';

/** One row of the Loss lines table (owner P02 D13): an automatic candidate or a manual line of the draft. */
export type LossLineRow =
  | { type: 'candidate'; key: string; candidate: CandidateView; saved: ReconciliationLineView | null; decision: CandidateDecision | null; uom: string | null; issues: WorkflowIssue[] }
  | { type: 'manual'; key: string; line: ManualDraft; uom: string | null; issues: WorkflowIssue[] };

/** The table's rows in the editor's order: the run's candidates, then the manual lines; each with the server's refusals of its line. */
export function lossLineRows(view: ReconciliationView, draft: DraftState, issues: Map<string, WorkflowIssue[]>): LossLineRow[] {
  const uomOf = (sliceId: string) => view.slices.find((s) => s.sliceId === sliceId)?.uom ?? null;
  const candidates: LossLineRow[] = view.candidates.map((candidate) => ({
    type: 'candidate',
    key: `decision:${candidate.autoKey}`,
    candidate,
    saved: view.lines.find((l) => l.autoKey === candidate.autoKey && l.action !== 'manual') ?? null,
    decision: draft.decisions[candidate.autoKey] ?? null,
    uom: uomOf(candidate.sliceId),
    issues: issues.get(`decision:${candidate.autoKey}`) ?? [],
  }));
  const manual: LossLineRow[] = draft.manual.map((line) => ({ type: 'manual', key: `manual:${line.uid}`, line, uom: uomOf(line.sliceId), issues: issues.get(`manual:${line.uid}`) ?? [] }));
  return [...candidates, ...manual];
}
