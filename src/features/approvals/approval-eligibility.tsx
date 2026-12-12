import type { ApprovalAction, ApprovalItem } from '@/api/v2/types/approvals';
import { ACTION_LABELS } from './approval-command';

/** "Approve and Reject", "Approve, Reject and Return to author". */
const joinedLabels = (actions: readonly ApprovalAction[]) => {
  const labels = actions.map((action) => ACTION_LABELS[action]);
  return labels.length > 1 ? `${labels.slice(0, -1).join(', ')} and ${labels.at(-1)}` : labels[0];
};

/**
 * Decisions refused to the reader (the separation of duties the server applies): one line naming them with the server's
 * reason, or that the record cannot be decided at all. It blocks an action, so it is a line, not a "!". Null otherwise.
 */
export function ApprovalRefusal({ item }: { item: ApprovalItem }) {
  const blocked = item.actions.filter((action) => action.disabledReason);
  if (blocked.length === 0) {
    if (item.actions.length > 0 || item.canDecide) return null;
    return <p className="text-sm" data-testid="approval-refusal"><span className="font-medium">You cannot decide this record:</span> {item.decisionBlockedReason}</p>;
  }
  return (
    <p className="text-sm" data-testid="approval-refusal">
      <span className="font-medium">{joinedLabels(blocked.map((action) => action.action))} {blocked.length > 1 ? 'are' : 'is'} not open to you:</span> {blocked[0].disabledReason}
    </p>
  );
}
