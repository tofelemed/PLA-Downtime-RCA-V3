import { useApprovalInboxCount } from '@/api/v2/queries/approvals';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';

/** The caller's pending approvals count from the server's count-only read; undefined while loading or at 0. */
export function usePendingApprovalsCount(): string | undefined {
  const count = useApprovalInboxCount().data?.count;
  const { number } = useNumberFormat();
  return count ? number(count) : undefined;
}
