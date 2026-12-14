import type { RcaTransitionBody } from '@/api/v2/queries/rca-commands';
import type { RcaStatus } from '@/api/v2/types/rca';
import type { RcaCaseReadinessView, RcaGateIssue } from '@/api/v2/types/rca-workflow';
import { stageIndexOf } from './case-stages';

/** Statuses after the investigation was accepted: the team is fixed (CA1 independence of the approver). */
export const TEAM_LOCKED_STATUSES: readonly string[] = ['Monitoring', 'Closure Review', 'Closed'];

/** One move the server offers from the current status, with what the screen must collect for it. */
export interface WorkflowMove {
  /** the status the move starts from (the reason a move asks for depends on it) */
  from: string;
  to: RcaStatus;
  label: string;
  /** a reason is written (rejection, reopening, going back) */
  needsNote: boolean;
  /** closure request: the residual risk disposition */
  needsResidualRisk: boolean;
  /** only an independent manager approver may make it */
  needsApprover: boolean;
  /** the server checks the investigation gate (CA5–CA7) or the closure gate (CA2, CA4) */
  gate: 'investigation' | 'closure' | null;
}

/** The header's move labels (owner P03 D6): a move that opens a dialog (a reason, the residual risk, a confirmation) ends in "…". */
const LABELS: Readonly<Record<string, string>> = {
  'Draft>In Progress': 'Start the investigation',
  'In Progress>Draft': 'Back to draft…',
  'In Progress>Analysis': 'Move to analysis',
  'Analysis>In Progress': 'Back to investigation…',
  'Analysis>Monitoring': 'Accept and start monitoring…',
  'Published>In Progress': 'Back to investigation…',
  'Published>Analysis': 'Move to analysis',
  'Published>Monitoring': 'Accept and start monitoring…',
  'Monitoring>Analysis': 'Back to analysis…',
  'Monitoring>Closure Review': 'Request closure…',
  'Closure Review>Monitoring': 'Reject the closure…',
  'Closure Review>Closed': 'Approve the closure…',
  'Closed>Analysis': 'Reopen…',
};

function gateOf(to: RcaStatus, gates: readonly string[]): WorkflowMove['gate'] {
  if (gates.includes('investigation')) return 'investigation';
  return gates.includes('closure_request') || to === 'Closed' ? 'closure' : null;
}

/** The moves of a readiness answer in the server's order, labelled for the buttons. */
export function workflowMoves(readiness: Pick<RcaCaseReadinessView, 'status' | 'next'>): WorkflowMove[] {
  return readiness.next.map(({ to, gates }) => ({
    from: readiness.status,
    to,
    label: LABELS[`${readiness.status}>${to}`] ?? `Move to ${to}`,
    needsNote: gates.includes('note'),
    needsResidualRisk: gates.includes('closure_request'),
    needsApprover: gates.includes('independent_approval'),
    gate: gateOf(to, gates),
  }));
}

/**
 * Blockers the server reported for the gate of a move. The residual-risk blocker of a closure request is
 * met by the text typed with the request, so it no longer blocks once that text is there.
 */
export function blockersOf(move: WorkflowMove, readiness: RcaCaseReadinessView, residualRisk: string): RcaGateIssue[] {
  if (move.gate === 'investigation') return readiness.investigation.blockers;
  if (move.gate !== 'closure') return [];
  const typed = residualRisk.trim() !== '';
  return readiness.closure.blockers.filter((issue) => !(move.needsResidualRisk && typed && issue.field === 'residualRisk'));
}

/** The transition body: the target plus the note and residual risk the move asks for (trimmed). */
export function transitionBody(move: WorkflowMove, input: { note: string; residualRisk: string }): RcaTransitionBody {
  const note = input.note.trim();
  const residualRisk = input.residualRisk.trim();
  return {
    to: move.to,
    ...(note ? { note } : {}),
    ...(move.needsResidualRisk && residualRisk ? { residualRisk } : {}),
  };
}

/** What a move's reason is for, by its start and target ("to reopen"); any other move with a reason goes back. */
const NOTE_PURPOSE: Readonly<Record<string, string>> = {
  'Closed>Analysis': 'to reopen',
  'Closure Review>Monitoring': 'to reject the closure',
};

/** What the reason of `move` is for: "to reject the closure", "to reopen", else "to go back". */
export const notePurposeOf = (move: Pick<WorkflowMove, 'from' | 'to'>) => NOTE_PURPOSE[`${move.from}>${move.to}`] ?? 'to go back';

/**
 * Why a move cannot be made yet, said beside its disabled button (page 19 ruling 14), or null when it has what it needs
 * on screen (the server re-checks every gate). The server's blockers come first; a closure request's own residual-risk
 * blocker is met by the text typed with it, so it asks for that text instead.
 */
export function moveBlockedReason(move: WorkflowMove, blockers: readonly RcaGateIssue[], input: { note: string; residualRisk: string }): string | null {
  const others = move.needsResidualRisk ? blockers.filter((issue) => issue.field !== 'residualRisk') : blockers;
  if (others.length > 0) return 'Clear the blockers above first.';
  if (move.needsNote && input.note.trim() === '') return `Write a reason ${notePurposeOf(move)}.`;
  if (move.needsResidualRisk && input.residualRisk.trim() === '') return 'Write the residual risk to request closure.';
  return blockers.length > 0 ? 'Clear the blockers above first.' : null;
}

/** The move's name without the dialog's "…" ("Request closure"), for the Next step title and the dialog. */
export const moveName = (move: Pick<WorkflowMove, 'label'>) => move.label.replace(/…$/, '');

/**
 * The header's primary move (owner P03 D6): a move to a later stage. A move to an earlier one goes back or rejects (grey),
 * except reopening a closed investigation, which is the one move left there. Read from the stage order, not the gates:
 * the server asks a reason for some moves back only.
 */
export const isForwardMove = (move: Pick<WorkflowMove, 'from' | 'to'>) => move.from === 'Closed' || stageIndexOf(move.to) > stageIndexOf(move.from);

/** The next move of the investigation: the first forward move the server offers from its status; null when none. */
export function nextMoveOf(readiness: Pick<RcaCaseReadinessView, 'status' | 'next'>): WorkflowMove | null {
  return workflowMoves(readiness).find(isForwardMove) ?? null;
}

/** The text a move's dialog asks for: a reason, the residual risk, or only a confirmation (with an optional note). */
export type MoveDialogKind = 'reason' | 'residualRisk' | 'confirm';

/**
 * The dialog a move opens, or null when the header button runs it at once (Start the investigation, Move to analysis). A
 * move back the server takes without a reason still confirms first, with an optional note, as one click never goes back.
 */
export function moveDialogOf(move: WorkflowMove): MoveDialogKind | null {
  if (move.needsNote) return 'reason';
  if (move.needsResidualRisk) return 'residualRisk';
  return moveConfirmation(move, move.from) || !isForwardMove(move) ? 'confirm' : null;
}

/**
 * Who decides when the user cannot, in the server's words (R4): "An independent manager approver decides: you are not
 * independent of the investigation (team lead)." or "Closure is approved by a manager approver.".
 */
export function approverReasonText(reason: string | null): string {
  if (!reason) return 'An independent manager approver decides.';
  if (reason.startsWith('not ')) return `An independent manager approver decides: you are ${reason}.`;
  return `${reason.charAt(0).toUpperCase()}${reason.slice(1)}.`;
}

/**
 * Why a header move is disabled, said on hover (owner P03 D6, R4): an approver move for someone who cannot decide (the
 * server's independence reason), else the server's blockers of its gate in words; the residual risk of a closure request is
 * asked in its dialog, so it never blocks the button. Null when the move can be opened.
 */
export function moveDisabledReason(move: WorkflowMove, readiness: RcaCaseReadinessView, text: (issue: RcaGateIssue) => string): string | null {
  if (move.needsApprover && !readiness.approver.canApprove) return approverReasonText(readiness.approver.reason);
  const blockers = blockersOf(move, readiness, '').filter((issue) => !(move.needsResidualRisk && issue.field === 'residualRisk'));
  if (blockers.length === 0) return null;
  const count = blockers.length === 1 ? '1 blocker' : `${blockers.length} blockers`;
  return `${count}: ${blockers.map(text).join(' · ')}`;
}

/** True when the move has what it needs on screen (the server re-checks every gate). */
export function moveReady(move: WorkflowMove, blockers: readonly RcaGateIssue[], input: { note: string; residualRisk: string }): boolean {
  return moveBlockedReason(move, blockers, input) === null;
}

/** A test-id safe slug of a status (`Closure Review` → `closure-review`). */
export const statusSlug = (status: string) => status.toLowerCase().replace(/\s+/g, '-');

/** What a move commits the case to, said before it runs (irreversible without a manager approver). */
export interface MoveConfirmation {
  title: string;
  description: string;
  confirmLabel: string;
}

/** The confirmation of an accept, closure request or closure approval; null for other moves. */
export function moveConfirmation(move: Pick<WorkflowMove, 'to' | 'needsResidualRisk'>, from: string): MoveConfirmation | null {
  if (move.to === 'Monitoring' && from !== 'Closure Review') {
    return {
      title: 'Accept the investigation?',
      description: 'The investigation team is locked from now on, so the closure approver can be judged independent of it. It moves to monitoring while the actions are verified; changing the team needs the investigation reopened.',
      confirmLabel: 'Accept the investigation',
    };
  }
  if (move.to === 'Closure Review' && move.needsResidualRisk) {
    return {
      title: 'Request closure?',
      description: 'The effectiveness verdict is frozen as it stands and sent with the residual risk to an independent manager approver. Edits to the actions no longer change the verdict under review.',
      confirmLabel: 'Request closure',
    };
  }
  if (move.to === 'Closed') {
    return {
      title: 'Approve the closure?',
      description: 'The investigation is closed and the RCA state of its linked events becomes completed. Reopening it later needs a manager approver and a reason.',
      confirmLabel: 'Approve the closure',
    };
  }
  return null;
}
