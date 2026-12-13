import { StatusBadge } from '@/features/ux-kit/status-badge';
import { StatusIcon } from '@/lib/icons';

/** Nothing in this view is valued (e.g. no standard cost in the policy): a status badge beside the card title (ruling 10). */
export function NotValuedBadge() {
  return (
    <StatusBadge tone="warning" icon={StatusIcon.warning} data-testid="report-value-not-valued">
      Not valued
    </StatusBadge>
  );
}
