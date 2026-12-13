import { useId } from 'react';
import type { RevisionSelector } from '@/api/v2/types/period-overview';
import type { ReconciliationView } from '@/api/v2/types/reconciliation';
import { approvalAccess } from '@/features/auth/approval-gate';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useCurrentUserId } from '@/features/auth/use-current-user-id';
import { Button } from '@/features/ux-kit/controls/button';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { EditorProblem } from '../editor/editor-problem';
import type { WorkflowActions } from '../hooks/use-workflow-actions';
import { approveGate, reviewGate } from '../model/display';
import { approvalCommandsOf, submitBlockers, type ApprovalCommand } from '../model/workflow-blockers';
import { ApproveRevisionDialog } from './approve-revision-dialog';
import { CertifyDayAction } from '../day/certify-day-action';
import { PeriodMoreMenu } from './period-more-menu';
import { ReasonConfirm } from './reason-confirm';
import { RecomputeState } from './recompute-state';
import { RejectDialog } from './reject-dialog';

export interface PeriodActionsProps {
  view: ReconciliationView;
  actions: WorkflowActions;
  /** the revision the header's select shows */
  shown: RevisionSelector;
  onShowCurrent: () => void;
  /** unsaved loss-line edits: they are never submitted */
  unsavedLines: boolean;
  timezone: string;
}

/** a refused command keeps its dialog open (the problem is shown in it) */
const orKeepOpen = (done: Promise<boolean>) => done.then((ok) => (ok ? undefined : Promise.reject(new Error('refused'))));

interface CommandProps {
  view: ReconciliationView;
  actions: WorkflowActions;
  busy: boolean;
}

/** Reject…, grey: the submitter (separation of duties) and a stale submission are refused, the reason on hover. */
function RejectAction({ view, actions, busy }: CommandProps) {
  const userId = useCurrentUserId();
  const { isSuperAdmin } = useCapabilities();
  const reasonId = useId();
  const gate = reviewGate(view, userId, isSuperAdmin);
  return (
    <>
      <RejectDialog view={view} disabled={busy || !gate.allowed} describedBy={gate.allowed ? undefined : reasonId} onConfirm={(reason, failed) => orKeepOpen(actions.reject(reason, failed))}>
        {actions.problem && <EditorProblem problem={actions.problem} />}
      </RejectDialog>
      <DisabledReason id={reasonId} reason={gate.reason} />
    </>
  );
}

/** Approve…, primary, behind its confirmation with the summary; refused (separation of duties, stale, bridge) says why. */
function ApproveAction({ view, actions, busy }: CommandProps) {
  const userId = useCurrentUserId();
  const { isSuperAdmin } = useCapabilities();
  const gate = approveGate(view, userId, isSuperAdmin);
  const access = approvalAccess(true, view.revision.submittedBy, userId, isSuperAdmin);
  return (
    <>
      <ApproveRevisionDialog view={view} access={access} disabled={busy || !gate.allowed} describedBy={gate.reason ? 'approve-gate' : undefined} onConfirm={(comment) => orKeepOpen(actions.approve(comment))}>
        {actions.problem && <EditorProblem problem={actions.problem} />}
      </ApproveRevisionDialog>
      <span id="approve-gate" className="sr-only" data-testid="approve-gate" data-code={gate.code ?? ''}>
        {gate.reason}
      </span>
    </>
  );
}

/** Submit for approval, primary: what the server's view says blocks it (not calculated, coding gate, unsaved lines) on hover. */
function SubmitAction({ view, actions, busy, unsavedLines }: CommandProps & { unsavedLines: boolean }) {
  const reasonId = useId();
  const reason = submitBlockers(view, unsavedLines).map((blocker) => blocker.text).join(' ');
  return (
    <>
      <Button size="sm" data-testid="wf-submit" disabled={busy || reason !== ''} aria-describedby={reason ? reasonId : undefined} onClick={() => void actions.submit()}>
        Submit for approval
      </Button>
      <DisabledReason id={reasonId} reason={reason} />
    </>
  );
}

/** Reopen for revision…, primary on an approved revision while the month allows a direct correction (UX D-7). */
function ReopenAction({ actions, busy, onShowCurrent }: Omit<CommandProps, 'view'> & { onShowCurrent: () => void }) {
  return (
    <ReasonConfirm trigger="Reopen…" triggerTestId="wf-revise" triggerVariant="default" triggerSize="sm" disabled={busy} title="Reopen this approved period?" description="A new draft revision is created for the engineer; the approved figures stay in force until the new revision is approved." confirmLabel="Reopen for revision" onConfirm={(reason) => orKeepOpen(actions.revise(reason)).then(onShowCurrent)}>
      {actions.problem && <EditorProblem problem={actions.problem} />}
    </ReasonConfirm>
  );
}

const has = (commands: readonly ApprovalCommand[], command: ApprovalCommand) => commands.includes(command);

/**
 * The role's workflow actions in the page header (owner P02 D3): grey Reject… and Recompute with its job state, More
 * (Cancel draft…, Pause for late data…, Propose a correction…, Export), then the primary — Submit for approval,
 * Approve…, Certify the day (a whole-day period, D10) or Reopen…. Same dialogs, server calls, role sets and separation of
 * duties as the former Approval card; nothing shows for a role with nothing to do.
 */
export function PeriodActions({ view, actions, shown, onShowCurrent, unsavedLines, timezone }: PeriodActionsProps) {
  const capabilities = useCapabilities();
  const commands = approvalCommandsOf(view.revision.lifecycle, capabilities, view.monthClose, shown);
  const busy = actions.pending !== null;
  const props = { view, actions, busy };
  return (
    <>
      {has(commands, 'reject') && <RejectAction {...props} />}
      {has(commands, 'recompute') && (
        <Button variant="secondary" size="sm" data-testid="wf-recompute" disabled={busy} onClick={() => void actions.recompute()}>
          Recompute
        </Button>
      )}
      <RecomputeState state={actions.recomputeState} />
      {capabilities.canViewAnalysis && <PeriodMoreMenu view={view} actions={actions} canCancel={has(commands, 'cancel')} timezone={timezone} />}
      {has(commands, 'submit') && <SubmitAction {...props} unsavedLines={unsavedLines} />}
      {has(commands, 'approve') && <ApproveAction {...props} />}
      {view.isDayGrain && shown === 'current' && <CertifyDayAction periodId={view.periodId} />}
      {has(commands, 'revise') && <ReopenAction actions={actions} busy={busy} onShowCurrent={onShowCurrent} />}
    </>
  );
}
