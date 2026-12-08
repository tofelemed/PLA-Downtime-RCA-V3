import { useApprovalInboxCount } from '@/api/v2/queries/approvals';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';

/** The caller's pending approvals count from the server's count-only read; undefined while loading or at 0. */
export function usePendingApprovalsCount(): string | undefined {
  const count = useApprovalInboxCount().data?.count;
  const { number } = useNumberFormat();
  return count ? number(count) : undefined;
}

/** The most the header badge shows; a larger count reads "99+" there, the exact count stays in the name and the inbox. */
const BADGE_MAX = 99;

/** The header badge's text (P4 follow-up 6): the count up to 99, else "99+"; undefined while loading or at 0. */
export function usePendingApprovalsBadge(): string | undefined {
  const count = useApprovalInboxCount().data?.count;
  if (!count) return undefined;
  return count > BADGE_MAX ? `${BADGE_MAX}+` : String(count);
}
