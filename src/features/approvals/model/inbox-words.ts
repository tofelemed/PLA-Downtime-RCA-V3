import { APPROVAL_KINDS } from '../approval-kinds';

const ALL = 'All my approval roles';
const LABELS: ReadonlyMap<string, string> = new Map(APPROVAL_KINDS);

/** The workflow option's words: "All my approval roles" or the workflow's plural name ("Demand statuses"). */
export const workflowOptionLabel = (kind: string): string => (kind ? LABELS.get(kind) ?? ALL : ALL);

/** "RCA closures" keeps its capitals mid-sentence; "Demand statuses" reads "demand statuses". */
const midSentence = (words: string) => (/^[A-Z]{2}/.test(words) ? words : words.charAt(0).toLowerCase() + words.slice(1));

/** The inbox's empty reason only (page 41 ruling 17): what the switch leaves out, or that nothing waits in the reader's roles. */
export function emptyReason(decidable: boolean, kind: string): string {
  if (decidable) return 'Nothing waits for your decision. Clear “Only what I can decide” to see requests others must decide.';
  return kind ? `No ${midSentence(workflowOptionLabel(kind))} wait in your approval roles.` : 'No record waits in your approval roles in this plant.';
}
