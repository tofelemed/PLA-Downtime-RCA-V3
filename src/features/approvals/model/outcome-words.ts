import type { ApprovalDecisionWord } from '@/api/v2/types/approvals';
import type { SelfDecisionKind } from '@/features/ux-kit/self-decision-kind';
import type { StatusTone } from '@/features/ux-kit/status-tone';

/** A decided record's outcome in the words of its own workflow (page 42 Ask 42.1, owner D22). */
export const OUTCOME_LABELS: Readonly<Record<ApprovalDecisionWord, string>> = {
  approved: 'Approved',
  rejected: 'Rejected',
  returned: 'Returned to author',
  retired: 'Retired',
  activated: 'Approved and activated',
  posted: 'Posted',
  accepted: 'Accepted',
  dismissed: 'Dismissed',
  closed: 'Closed',
  reviewed: 'Materiality reviewed',
  signed_off: 'Finance signed off',
  locked: 'Locked',
  merged: 'Merged',
  kept_both: 'Kept both',
  undone: 'Merge undone',
  expired: 'Expired',
  withdrawn: 'Withdrawn',
  // UI review 42.5: an RCA closure or a month step undone by a reopen
  reopened: 'Reopened',
};

/**
 * The outcome in the band and the Decision card (UI review 42.5): a rejected RCA closure is stored as "returned" (the
 * investigation goes back to Monitoring) and reads "Rejected", the word of its button "Reject the closure" and of the
 * case history "Closure rejected" (owner D35).
 */
export function outcomeLabel(kind: string, decision: ApprovalDecisionWord): string {
  if (kind === 'rca-closure' && decision === 'returned') return 'Rejected';
  return OUTCOME_LABELS[decision];
}

/**
 * The Decision card's reason when none is stored: a retired rule's reason was not kept before 15 Nov 2026 (page 50's
 * optional "Why" keeps it since owner D35), so it reads "Not recorded"; elsewhere the decider gave none (UI review 42.5).
 */
export const absentReasonText = (kind: string, decision: ApprovalDecisionWord): string =>
  kind === 'rule' && decision === 'retired' ? 'Not recorded' : 'Not stated';

/** Done is success; a decision that keeps things as they were, or ends a request, is neutral (never red). */
const SUCCESS: ReadonlySet<ApprovalDecisionWord> = new Set(['approved', 'activated', 'posted', 'accepted', 'closed', 'reviewed', 'signed_off', 'locked', 'merged']);

export const outcomeTone = (decision: ApprovalDecisionWord): StatusTone => (SUCCESS.has(decision) ? 'success' : 'neutral');

/** The self-decision badge's words: "Self-approved" for an approval, "Self-decided" for the other decisions. */
export const outcomeSelfKind = (decision: ApprovalDecisionWord): SelfDecisionKind =>
  decision === 'approved' || decision === 'activated' ? 'approved' : 'decided';
