import { APPROVAL_KINDS } from '../approval-kinds';

const ALL = 'All approvals';
const LABELS: ReadonlyMap<string, string> = new Map(APPROVAL_KINDS);

/** The workflow option's words: "All approvals" or the workflow's plural name ("Demand statuses"). */
export const workflowOptionLabel = (kind: string): string => (kind ? LABELS.get(kind) ?? ALL : ALL);

/** "RCA closures" keeps its capitals mid-sentence; "Demand statuses" reads "demand statuses". */
const midSentence = (words: string) => (/^[A-Z]{2}/.test(words) ? words : words.charAt(0).toLowerCase() + words.slice(1));

/** The inbox's empty result: nothing waits for the reader's decision, in the chosen workflow when there is one. */
export function emptyReason(kind: string): string {
  return kind ? `No ${midSentence(workflowOptionLabel(kind))} wait for your decision.` : 'Nothing waits for your decision.';
}
