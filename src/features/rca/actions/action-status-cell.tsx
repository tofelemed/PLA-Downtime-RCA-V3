import type { RcaActionView } from '@/api/v2/types/rca';
import { useNativeSelectClass } from '@/features/ux-kit/controls/control-place';
import { RCA_ACTION_STATUS_LABELS } from '@/features/ux-kit/labels/rca-labels';
import { statusChoices } from '../model/action-access';
import { ACTION_STATUSES, asActionStatus, type ActionStatus } from '../model/action-queue-filters';
import { ActionStatusBadge } from './action-status-badge';
import { useActionAccess } from './use-action-access';
import { useCanWriteRca } from './use-can-write-rca';

export interface ActionStatusCellProps {
  action: RcaActionView;
  onChange: (action: RcaActionView, status: ActionStatus) => void;
}

/**
 * The status of one action in its row (P03 D9): a select sized by its place when the user may change it — every status
 * for RCA writers, open and in progress for the owner who is not a writer — else the badge, never a disabled select.
 */
export function ActionStatusCell({ action, onChange }: ActionStatusCellProps) {
  const canWriteRca = useCanWriteRca();
  const access = useActionAccess(action);
  const selectClass = useNativeSelectClass();
  if (!access.canWork && !canWriteRca) return <ActionStatusBadge status={action.status} testId="action-status" />;
  return (
    <select
      className={selectClass}
      aria-label={`Status of ${action.title}`}
      value={action.status}
      data-testid="action-status-select"
      onChange={(e) => onChange(action, asActionStatus(e.target.value) ?? 'open')}
    >
      {statusChoices(ACTION_STATUSES, access, action.status).map((status) => (
        <option key={status} value={status}>
          {RCA_ACTION_STATUS_LABELS[status]}
        </option>
      ))}
    </select>
  );
}
