import type { ApprovalAction, ApprovalItem } from '@/api/v2/types/approvals';
import { ACTION_LABELS } from './approval-command';
import { Link } from 'react-router-dom';
import { useWorkspaceLink } from './use-workspace-link';

/** "Approve and Reject", "Approve, Reject and Return to author". */
const joinedLabels = (actions: readonly ApprovalAction[]) => {
  const labels = actions.map((action) => ACTION_LABELS[action]);
  return labels.length > 1 ? `${labels.slice(0, -1).join(', ')} and ${labels.at(-1)}` : labels[0];
};

/** Approve closed because the record itself is not ready: what it waits for, and the record's page where that is done. */
function WaitingLine({ item }: { item: ApprovalItem }) {
  const link = useWorkspaceLink(item);
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm" data-testid="approval-waits-for">
      <p><span className="font-medium">Approve is not open yet:</span> {item.waitsFor}</p>
      {link?.href && <Link className="whitespace-nowrap font-medium text-primary hover:underline" to={link.href}>{link.label}</Link>}
    </div>
  );
}

/**
 * Decisions refused to the reader (the separation of duties the server applies): one line naming them with the server's
 * reason, or that the record cannot be decided at all; a record not ready yet says what it waits for. It blocks an
 * action, so it is a line, not a "!". Null otherwise.
 */
export function ApprovalRefusal({ item }: { item: ApprovalItem }) {
  const waitsFor = (action: { disabledReason: string | null }) => Boolean(item.waitsFor) && action.disabledReason === item.waitsFor;
  const blocked = item.actions.filter((action) => action.disabledReason && !waitsFor(action));
  if (blocked.length === 0) {
    if (item.actions.some(waitsFor)) return <WaitingLine item={item} />;
    if (item.actions.length > 0 || item.canDecide) return null;
    return <p className="text-sm" data-testid="approval-refusal"><span className="font-medium">You cannot decide this record:</span> {item.decisionBlockedReason}</p>;
  }
  return (
    <p className="text-sm" data-testid="approval-refusal">
      <span className="font-medium">{joinedLabels(blocked.map((action) => action.action))} {blocked.length > 1 ? 'are' : 'is'} not open to you:</span> {blocked[0].disabledReason}
    </p>
  );
}
