import { useId } from 'react';
import type { ApprovalItem } from '@/api/v2/types/approvals';
import type { ReconciliationView } from '@/api/v2/types/reconciliation';
import { approvalAccess } from '@/features/auth/approval-gate';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useCurrentUserId } from '@/features/auth/use-current-user-id';
import { EditorProblem } from '@/features/plan-dashboard/editor/editor-problem';
import { useWorkflowActions } from '@/features/plan-dashboard/hooks/use-workflow-actions';
import { approveGate, reviewGate } from '@/features/plan-dashboard/model/display';
import { ApproveRevisionDialog } from '@/features/plan-dashboard/workflow/approve-revision-dialog';
import { RejectDialog } from '@/features/plan-dashboard/workflow/reject-dialog';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { usePendingRevision } from '../evidence/use-pending-revision';
import type { InlineFormProps } from './inline-form-props';
import type { OnDecided } from './use-decided-when';

/** a refused command keeps its dialog open (the problem is shown in it) */
const orKeepOpen = (done: Promise<boolean>, onDone: () => void) =>
  done.then((ok) => (ok ? onDone() : Promise.reject(new Error('refused'))));

/**
 * Reject… (grey) and Approve… (primary) with the period page's own dialogs, gates and separation-of-duties checks (the
 * server decides); a refused decision says why on hover, a refusal by the server stays in its dialog.
 */
function ReviewButtons({ view, onDecided }: { view: ReconciliationView; onDecided: OnDecided }) {
  const userId = useCurrentUserId();
  const { isSuperAdmin, canApproveRevisions } = useCapabilities();
  const actions = useWorkflowActions(view);
  const rejectId = useId();
  const review = reviewGate(view, userId, isSuperAdmin);
  const approve = approveGate(view, userId, isSuperAdmin);
  const access = approvalAccess(canApproveRevisions, view.revision.submittedBy, userId, isSuperAdmin);
  const busy = actions.pending !== null;
  const problem = actions.problem && <EditorProblem problem={actions.problem} />;
  return (
    <>
      <RejectDialog view={view} disabled={busy || !review.allowed} describedBy={review.allowed ? undefined : rejectId} onConfirm={(reason, failed) => orKeepOpen(actions.reject(reason, failed), () => onDecided('Revision returned to its preparer'))}>
        {problem}
      </RejectDialog>
      <DisabledReason id={rejectId} reason={review.reason} />
      <ApproveRevisionDialog view={view} access={access} disabled={busy || !approve.allowed} describedBy={approve.reason ? 'inline-approve-gate' : undefined}
        onConfirm={(comment) => orKeepOpen(actions.approve(comment), () => onDecided('Revision approved'))}>
        {problem}
      </ApproveRevisionDialog>
      <span id="inline-approve-gate" className="sr-only" data-testid="approve-gate" data-code={approve.code ?? ''}>
        {approve.reason}
      </span>
    </>
  );
}

/**
 * The period review's decision in the approval page's header (owner P02 D3): Reject… and Approve… for plant management
 * and production accounting, once the revision waiting is the current one. Nothing for other roles: the page says who
 * decides in its facts.
 */
export function PeriodReviewActions({ item, onDecided }: { item: ApprovalItem; onDecided: OnDecided }) {
  const { canApproveRevisions, isSuperAdmin } = useCapabilities();
  const { view } = usePendingRevision(item);
  if (!view || (!canApproveRevisions && !isSuperAdmin)) return null;
  return <ReviewButtons view={view} onDecided={onDecided} />;
}

/**
 * Period revision review inside "Your decision" (a decided record's layout and other hosts): who decides and whether the
 * waiting revision was replaced; the decision itself is in the page header (`PeriodReviewActions`).
 */
export function PeriodReviewDecision({ item }: InlineFormProps) {
  const { canApproveRevisions, isSuperAdmin } = useCapabilities();
  const { query, newer } = usePendingRevision(item);
  if (!canApproveRevisions && !isSuperAdmin) return <p className="text-sm">Period revisions are approved by plant management or production accounting.</p>;
  return (
    <DataState state={dataStateOf(query)} error={query.error} onRetry={() => void query.refetch()}>
      {newer && <p className="text-sm" data-testid="period-newer-revision">This period has a newer revision. Open the period to review it.</p>}
    </DataState>
  );
}
