import { useReconciliation } from '@/api/v2/queries/period-overview';
import type { ApprovalItem } from '@/api/v2/types/approvals';

/**
 * The period's current reconciliation, read once for the approval page (the evidence and the decision share the
 * cached read): `view` only when the current revision is the one waiting for approval, `newer` when another revision
 * has replaced it since.
 */
export function usePendingRevision(item: Pick<ApprovalItem, 'id' | 'target'>) {
  const query = useReconciliation(item.target.periodId);
  const data = query.data;
  const view = data && data.revision.id === item.id ? data : null;
  return { query, view, newer: Boolean(data) && view === null };
}
