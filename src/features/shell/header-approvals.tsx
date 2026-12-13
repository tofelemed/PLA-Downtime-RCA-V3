import { Link } from 'react-router-dom';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { TO_APPROVE_PATH } from '@/features/month-close/my-work-tabs';
import { EntityIcon } from '@/lib/icons';
import { usePendingApprovalsBadge, usePendingApprovalsCount } from './pending-approvals-badge';

const LABEL = 'Pending approvals';

function ApprovalsButton() {
  const count = usePendingApprovalsCount();
  const badge = usePendingApprovalsBadge();
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Link
          to={TO_APPROVE_PATH}
          aria-label={count ? `${LABEL}, ${count} pending` : LABEL}
          data-testid="header-approvals"
          className="relative inline-flex h-10 w-10 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <EntityIcon.approvals className="h-5 w-5" aria-hidden />
          {/* the one place the count shows (owner rule: each fact once); pending = the warning tone (skill §4) */}
          {badge && (
            <span aria-hidden className="absolute right-0 top-0 rounded-full border border-status-warning-fg bg-status-warning-bg px-1.5 text-xs font-semibold text-status-warning-fg">
              {badge}
            </span>
          )}
        </Link>
      </TooltipTrigger>
      <TooltipContent>{LABEL}</TooltipContent>
    </Tooltip>
  );
}

/**
 * The header's one approvals badge with its count ("99+" past 99), opening My work › To approve (owner 13 Dec 2026); only
 * for users who decide approvals.
 */
export function HeaderApprovals() {
  const { canReachApprovals } = useCapabilities();
  return canReachApprovals ? <ApprovalsButton /> : null;
}
