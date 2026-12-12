import type { ApprovalAction, ApprovalItem } from '@/api/v2/types/approvals';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useCurrentUserId } from '@/features/auth/use-current-user-id';

const APPROVALS: readonly ApprovalAction[] = ['approve', 'activate'];
const NO_AUTHOR_RULE: ReadonlySet<string> = new Set(['finance-posting', 'month-lock']);

/**
 * A SuperAdmin's own request (owner 2026-10-16): the one line of the "!" beside "Requested by" — it may decide, and the
 * record will show the self-decision. Null for everyone else, and for workflows without a requester rule.
 */
export function useOwnRequestWarning(item: ApprovalItem): string | null {
  const { isSuperAdmin } = useCapabilities();
  const userId = useCurrentUserId();
  const own = item.authorId !== null && item.authorId === userId && !NO_AUTHOR_RULE.has(item.kind);
  if (!isSuperAdmin || !own) return null;
  const approves = item.actions.some((action) => !action.disabledReason && APPROVALS.includes(action.action));
  return `You requested this. The record will show “${approves ? 'Self-approved (SuperAdmin)' : 'Self-decided (SuperAdmin)'}”.`;
}
