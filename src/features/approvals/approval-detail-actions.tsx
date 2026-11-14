import type { ApprovalAction, ApprovalItem } from '@/api/v2/types/approvals';
import { ApprovalDecisionDialog } from './approval-decision-dialog';

interface Props {
  item: ApprovalItem;
  onDecided: (action: ApprovalAction) => void;
}

const POSITIVE: readonly ApprovalAction[] = ['approve', 'activate'];

/**
 * The decisions this record's workflow offers the reader (page 42 ruling 9): one primary, Approve or Approve & activate;
 * Retire, Reject and Return to author outlined on their own line under a rule, as page 37's destructive steps.
 */
export function ApprovalDetailActions({ item, onDecided }: Props) {
  const open = item.actions.filter((action) => !action.disabledReason).map((action) => action.action);
  if (open.length === 0) return null;
  const positive = open.filter((action) => POSITIVE.includes(action));
  const destructive = open.filter((action) => !POSITIVE.includes(action));
  return (
    <div className="space-y-3" data-testid="approval-detail-actions">
      {positive.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {positive.map((action) => <ApprovalDecisionDialog key={action} item={item} action={action} onDecided={onDecided} />)}
        </div>
      )}
      {destructive.length > 0 && (
        <div className={positive.length > 0 ? 'flex flex-wrap items-center gap-2 border-t pt-3' : 'flex flex-wrap items-center gap-2'} data-testid="approval-destructive-decisions">
          {destructive.map((action) => <ApprovalDecisionDialog key={action} item={item} action={action} onDecided={onDecided} />)}
        </div>
      )}
    </div>
  );
}
