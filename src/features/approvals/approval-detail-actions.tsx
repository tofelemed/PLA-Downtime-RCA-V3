import type { ApprovalAction, ApprovalItem } from '@/api/v2/types/approvals';
import { ApprovalDecisionDialog } from './approval-decision-dialog';

interface Props {
  item: ApprovalItem;
  onDecided: (action: ApprovalAction) => void;
}

const POSITIVE: readonly ApprovalAction[] = ['approve', 'activate'];

/**
 * The decisions this record's workflow offers the reader, on one row at one height: the primary first (Approve or
 * Approve & activate), then Reject, Return to author or Retire outlined.
 */
export function ApprovalDetailActions({ item, onDecided }: Props) {
  const open = item.actions.filter((action) => !action.disabledReason).map((action) => action.action);
  if (open.length === 0) return null;
  const ordered = [...open.filter((action) => POSITIVE.includes(action)), ...open.filter((action) => !POSITIVE.includes(action))];
  return (
    <div className="flex flex-wrap items-center gap-2" data-testid="approval-detail-actions">
      {ordered.map((action) => <ApprovalDecisionDialog key={action} item={item} action={action} onDecided={onDecided} />)}
    </div>
  );
}
