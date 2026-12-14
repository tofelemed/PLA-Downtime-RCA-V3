import type { RcaActionView } from '@/api/v2/types/rca';
import { labelOf, useUserNames } from '@/features/ux-kit/labels';
import { RCA_ACTION_TYPE_LABELS } from '@/features/ux-kit/labels/rca-labels';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { ActionOverdueBadge } from '../../actions/action-meta';
import { ActionStatusBadge } from '../../actions/action-status-badge';

/**
 * The action's label row under its title (P03 D9, as the sample): status, Overdue (a warning), type and owner — each
 * fact once; the page's cards hold the rest.
 */
export function ActionLabels({ action }: { action: RcaActionView }) {
  const users = useUserNames([action.ownerId]);
  return (
    <div className="flex flex-wrap items-center gap-1.5" data-testid="action-labels">
      <ActionStatusBadge status={action.status} testId="action-status" />
      <ActionOverdueBadge action={action} />
      <StatusBadge tone="neutral" data-testid="action-type">
        {action.actionType ? labelOf(RCA_ACTION_TYPE_LABELS, action.actionType) : 'Type not chosen'}
      </StatusBadge>
      <StatusBadge tone="neutral" data-testid="action-owner">
        {action.ownerId ? `Owner ${users.nameOf(action.ownerId)}` : 'No owner'}
      </StatusBadge>
    </div>
  );
}
