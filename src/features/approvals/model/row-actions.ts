import type { ApprovalItem } from '@/api/v2/types/approvals';
import { isWaitingForRecompute } from './waiting-for-recompute';

/**
 * A row with a quick decision or a blocked reason: the Decide column is shown only when some row has one. A submission
 * waiting for recompute has none (owner P02 D11: not actionable, its state says why).
 */
export const hasRowActions = (item: ApprovalItem) => !isWaitingForRecompute(item) && (Boolean(item.decisionBlockedReason) || item.actions.length > 0);
