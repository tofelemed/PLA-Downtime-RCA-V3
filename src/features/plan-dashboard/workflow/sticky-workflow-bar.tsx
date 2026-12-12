import { Button } from '@/features/ux-kit/controls/button';
import type { ReconciliationView } from '@/api/v2/types/reconciliation';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { RevisionBadge } from '../components/revision-badge';
import { EditorProblem } from '../editor/editor-problem';
import type { WorkflowActions } from '../hooks/use-workflow-actions';
import { submitBlockers } from '../model/workflow-blockers';
import { RecomputeState } from './recompute-state';

export interface StickyWorkflowBarProps {
  view: ReconciliationView;
  actions: WorkflowActions;
  unsavedLines: boolean;
  /** the full workflow bar is on screen (Review & close): only state and recompute progress here */
  compact: boolean;
}

const BLOCKERS_ID = 'sticky-submit-blockers';

function SubmitControl({ actions, reason }: { actions: WorkflowActions; reason: string }) {
  return (
    <>
      <Button size="sm" data-testid="sticky-submit" disabled={actions.pending !== null || reason !== ''} aria-describedby={reason ? BLOCKERS_ID : undefined} onClick={() => void actions.submit()}>
        Submit for approval
      </Button>
      <DisabledReason id={BLOCKERS_ID} reason={reason} />
    </>
  );
}

/**
 * Compact workflow strip pinned under the band on every period section (UX audit D-10, L4; page 10 ruling 8): the
 * revision state once (tone, glyph and word), "Approved revision n in force" while another revision is shown, Submit
 * with what blocks it, and the recompute job's state. It shares the workspace's commands with the full workflow bar.
 * It links nowhere: the "Review & close" tab below is the same target.
 */
export function StickyWorkflowBar({ view, actions, unsavedLines, compact }: StickyWorkflowBarProps) {
  const { canWritePeriods } = useCapabilities();
  const { revision, publishedRevision } = view;
  const canSubmit = canWritePeriods && revision.lifecycle === 'draft' && !compact;
  const reason = submitBlockers(view, unsavedLines).map((b) => b.text).join(' ');
  return (
    <div className="sticky top-0 z-20 flex flex-wrap items-center gap-2 rounded-md border bg-background/95 px-2 py-1.5 text-sm shadow-sm backdrop-blur" data-testid="sticky-workflow-bar" data-lifecycle={revision.lifecycle} role="region" aria-label="Period workflow">
      <RevisionBadge revision={revision} testId="sticky-lifecycle" />
      {publishedRevision !== null && publishedRevision !== revision.revision && <span className="text-xs text-muted-foreground">Approved revision {publishedRevision} in force</span>}
      {canSubmit && <SubmitControl actions={actions} reason={reason} />}
      <RecomputeState state={actions.recomputeState} testId="sticky-recompute-state" />
      {!compact && actions.problem && (
        <div className="basis-full">
          <EditorProblem problem={actions.problem} />
        </div>
      )}
    </div>
  );
}
