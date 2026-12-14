/** Wording of a SuperAdmin self-decision badge: an approval, or another decision (rejection, review, sign-off). */
export type SelfDecisionKind = 'approved' | 'decided';

/** The badge wording for a record state: a rejection is "decided", anything else "approved". */
export function selfDecisionKindOf(state: string | null | undefined): SelfDecisionKind {
  return state === 'rejected' ? 'decided' : 'approved';
}

/** A SuperAdmin's decision on its own draft as one hover line beside a version (owner 14 Dec 2026: no paragraph). */
export const SELF_APPROVED_LINE = 'Self-approved by a SuperAdmin';
