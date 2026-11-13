import type { RevisionSelector } from '@/api/v2/types/period-overview';
import type { MonthCloseStateView, ReconciliationView } from '@/api/v2/types/reconciliation';

/** One reason the shown draft cannot be submitted yet, read from the server's view (never recomputed here). */
export interface SubmitBlocker {
  code: 'NOT_CALCULATED' | 'CODING_GATE' | 'UNSAVED_LINES';
  text: string;
}

/**
 * What stands between the draft and "Submit for approval", from the server's flags: no calculation run,
 * a failing coding gate in `block` mode (the server's `passes`), and unsaved line edits (they are never
 * submitted). The server still checks residual, tolerance and coverage on submit; its refusal is shown.
 */
export function submitBlockers(view: ReconciliationView, unsavedLines: boolean): SubmitBlocker[] {
  if (view.revision.lifecycle !== 'draft') return [];
  const blockers: SubmitBlocker[] = [];
  if (!view.baseRunId) blockers.push({ code: 'NOT_CALCULATED', text: 'Not calculated yet: recompute first.' });
  const gate = view.codingGate;
  if (gate && gate.mode === 'block' && !gate.passes) {
    blockers.push({ code: 'CODING_GATE', text: `Stop coding is below the submission gate (${gate.uncoded} stops without a reason).` });
  }
  if (unsavedLines) blockers.push({ code: 'UNSAVED_LINES', text: 'Unsaved loss-line changes: save or discard them on Reconciliation first.' });
  return blockers;
}

/**
 * How much the sticky workflow strip shows: Review & close has the full workflow bar, so there the strip only says the
 * state; the approved view never submits. It links nowhere: the "Review & close" tab is the same target (page 10 ruling 8).
 */
export function stickyPlacement(section: string, shown: RevisionSelector): { compact: boolean } {
  return { compact: section === 'review' || shown !== 'current' };
}

/** A command of the Approval card. */
export type ApprovalCommand = 'recompute' | 'submit' | 'cancel' | 'approve' | 'reject' | 'revise';

/** The capabilities the Approval card's commands follow (`useCapabilities`). */
export interface ApprovalCapabilities {
  canWritePeriods: boolean;
  canApproveRevisions: boolean;
}

type Lifecycle = ReconciliationView['revision']['lifecycle'];

/** A period writer's commands: recompute (on the current revision) until approved; submit and cancel on a draft. */
function writerCommands(lifecycle: Lifecycle, shown: RevisionSelector): ApprovalCommand[] {
  if (lifecycle === 'approved') return [];
  const recompute: ApprovalCommand[] = shown === 'current' ? ['recompute'] : [];
  return lifecycle === 'draft' ? [...recompute, 'submit', 'cancel'] : recompute;
}

/** A revision approver's commands: approve and reject in review; reopen an approved one while the month allows it. */
function approverCommands(lifecycle: Lifecycle, monthClose: Pick<MonthCloseStateView, 'correctionPath'> | undefined): ApprovalCommand[] {
  if (lifecycle === 'in_review') return ['approve', 'reject'];
  // `allowsDirectRevision`: an older server without the month's state keeps the direct correction
  const direct = (monthClose?.correctionPath ?? 'direct') === 'direct';
  return lifecycle === 'approved' && direct ? ['revise'] : [];
}

/**
 * The commands the Approval card offers for a lifecycle and the user's capabilities (UI review 10.2): a draft —
 * recompute (on the current revision), submit and cancel for period writers; in review — recompute for writers, approve
 * and reject for approvers; approved — reopen for approvers while the month allows a direct correction. The server
 * still decides; an empty list means the card says that nothing applies to this role.
 */
export function approvalCommandsOf(lifecycle: Lifecycle, capabilities: ApprovalCapabilities, monthClose: Pick<MonthCloseStateView, 'correctionPath'> | undefined, shown: RevisionSelector = 'current'): ApprovalCommand[] {
  const written = capabilities.canWritePeriods ? writerCommands(lifecycle, shown) : [];
  const decided = capabilities.canApproveRevisions ? approverCommands(lifecycle, monthClose) : [];
  return [...written, ...decided];
}
