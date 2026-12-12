import type { ApprovalItem } from '@/api/v2/types/approvals';

/** A row with a quick decision or a blocked reason: the Decide column is shown only when some row has one. */
export const hasRowActions = (item: ApprovalItem) => Boolean(item.decisionBlockedReason) || item.actions.length > 0;
