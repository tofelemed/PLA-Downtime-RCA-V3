import { usePeriodAccounting } from '@/api/v2/queries/production-periods';
import type { ApprovalItem } from '@/api/v2/types/approvals';
import type { ReconciliationView } from '@/api/v2/types/reconciliation';
import { ReconciliationSummary } from '@/features/plan-dashboard/components/reconciliation-summary';
import { LossLineEditor } from '@/features/plan-dashboard/editor/loss-line-editor';
import { BridgeReviewPanel } from '@/features/plan-dashboard/workflow/bridge-review-panel';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import { ApprovalChangesCard } from '../changes/approval-changes-panel';
import { useApprovalChanges } from '../changes/use-approval-changes';
import { PeriodExceptionsCard } from './period-exceptions-card';
import { RevisionHistoryCard } from './revision-history-card';
import { usePendingRevision } from './use-pending-revision';

/** The period page's "Accounting result" card for the revision under review: the statement, its checks and flags. */
function AccountingResult({ view }: { view: ReconciliationView }) {
  const { timezone } = usePlantTimezone();
  const accounting = usePeriodAccounting(view.periodId, { revision: view.revision.revision });
  return <ReconciliationSummary view={view} accounting={accounting.data ?? null} timezone={timezone} framed />;
}

/** Beside the decision: the period's loss accounting statement, read only, once the revision under review is loaded. */
export function PeriodReviewLead({ item }: { item: ApprovalItem }) {
  const { query, view } = usePendingRevision(item);
  return (
    <DataState state={dataStateOf(query)} error={query.error} onRetry={() => void query.refetch()}>
      {view && <AccountingResult view={view} />}
    </DataState>
  );
}

/**
 * What changes against the approved revision; a first revision has no predecessor, and its full content is already
 * the statement and the loss lines on this page (each fact once).
 */
function RevisionChanges({ item }: { item: ApprovalItem }) {
  const changes = useApprovalChanges(item);
  if (changes.data?.mode === 'full') return null;
  return <ApprovalChangesCard item={item} />;
}

/**
 * Under the decision, in reading order: the bridge's second review where the policy asks for one, what changes against
 * the approved revision, the loss lines (read only), then the open exceptions beside the revision history.
 */
export function PeriodReviewDetails({ item }: { item: ApprovalItem }) {
  const { timezone } = usePlantTimezone();
  const { view } = usePendingRevision(item);
  if (!view) return null;
  return (
    <div className="space-y-4" data-testid="period-review-evidence">
      <BridgeReviewPanel view={view} />
      <RevisionChanges item={item} />
      <LossLineEditor view={view} timezone={timezone} readOnly />
      <div className="grid items-start gap-4 xl:grid-cols-2">
        <PeriodExceptionsCard periodId={view.periodId} />
        <RevisionHistoryCard periodId={view.periodId} />
      </div>
    </div>
  );
}
