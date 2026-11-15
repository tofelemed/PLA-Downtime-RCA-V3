/** The value column of a pending record, when its kind names none of its own. */
export const PENDING_LABEL = 'Pending';

/** The decisions whose own word heads the value column; any other decision reads "Value". */
const DECIDED_WORDS: Readonly<Record<string, string>> = {
  approved: 'Approved',
  activated: 'Approved',
  rejected: 'Rejected',
  returned: 'Returned',
};

/**
 * The value column of What changes (fix round 9, page 42 follow-up of UI review 42.5): "Pending" while pending; once
 * decided the decision's word ("Approved", "Rejected", "Returned"), else "Value". A rejected RCA closure is stored as
 * "returned" and reads "Rejected" (owner D35). A column the kind names itself ("Revision 3", "Suggested duplicate")
 * keeps its words.
 */
export function decidedAfterLabel(
  kind: string,
  decision: string | null,
  label: string,
): string {
  if (!decision || label !== PENDING_LABEL) return label;
  if (kind === 'rca-closure' && decision === 'returned') return 'Rejected';
  return DECIDED_WORDS[decision] ?? 'Value';
}
