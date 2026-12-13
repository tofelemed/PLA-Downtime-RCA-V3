import { usePeriodAccounting } from '@/api/v2/queries/production-periods';
import type { ApprovalItem } from '@/api/v2/types/approvals';
import type { ReconciliationView } from '@/api/v2/types/reconciliation';
import { AccountingBody } from '@/features/plan-dashboard/components/accounting-body';
import { PeriodHeader } from '@/features/plan-dashboard/components/period-header';
import { LossLineEditor } from '@/features/plan-dashboard/editor/loss-line-editor';
import { periodPath } from '@/features/plan-dashboard/model/period-navigation';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import { ApprovalRefusal } from '../approval-eligibility';
import { ApprovalChangesCard } from '../changes/approval-changes-panel';
import { useApprovalChanges } from '../changes/use-approval-changes';
import { PeriodExceptionsCard } from './period-exceptions-card';
import { PeriodRequestLabels } from './period-request-labels';
import { RevisionHistoryCard } from './revision-history-card';
import { usePendingRevision } from './use-pending-revision';

/**
 * What changes against the approved revision; a first revision has no predecessor, and its full content is already
 * the statement and the loss lines on this page (each fact once).
 */
function RevisionChanges({ item }: { item: ApprovalItem }) {
  const changes = useApprovalChanges(item);
  if (changes.data?.mode === 'full') return null;
  return <ApprovalChangesCard item={item} />;
}

/** The revision under review in the period page's Accounting composition (one component, owner P02), its lines read only. */
function ReviewAccounting({ view }: { view: ReconciliationView }) {
  const { timezone } = usePlantTimezone();
  const accounting = usePeriodAccounting(view.periodId, { revision: view.revision.revision });
  return (
    <AccountingBody
      view={view}
      ledger="plan"
      shown="current"
      accounting={accounting.data ?? null}
      timezone={timezone}
      historyHref={periodPath(null, view.periodId, 'history')}
      lines={<LossLineEditor view={view} timezone={timezone} readOnly />}
    />
  );
}

/**
 * The period review's approval page body (owner P02): the request as labels, the blocking notices, then the period
 * page's Accounting composition — statement, Close checks, Loss value, loss lines — what changes against the approved
 * revision, and the open exceptions beside the revision history. Approve and Reject are in the page header.
 */
export function PeriodReviewBody({ item }: { item: ApprovalItem }) {
  const { query, view, newer } = usePendingRevision(item);
  return (
    <div className="space-y-4" data-testid="approval-evidence">
      <PeriodRequestLabels item={item} />
      <ApprovalRefusal item={item} />
      <DataState state={dataStateOf(query)} error={query.error} onRetry={() => void query.refetch()}>
        {newer && <p className="text-sm" data-testid="period-newer-revision">This period has a newer revision. Open the period to review it.</p>}
        {view && (
          <div className="space-y-4" data-testid="period-review-evidence">
            <PeriodHeader view={view} />
            <ReviewAccounting view={view} />
            <RevisionChanges item={item} />
            <div className="grid items-start gap-4 xl:grid-cols-2">
              <PeriodExceptionsCard periodId={view.periodId} />
              <RevisionHistoryCard periodId={view.periodId} />
            </div>
          </div>
        )}
      </DataState>
    </div>
  );
}
