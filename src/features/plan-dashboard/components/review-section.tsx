import type { RevisionSelector } from '@/api/v2/types/period-overview';
import type { ReconciliationView } from '@/api/v2/types/reconciliation';
import { CodingGatePanel } from '../coding/coding-gate-panel';
import { PeriodDayPanel } from '../day/day-certification-panel';
import { usePeriodRegime } from '../hooks/use-period-regime';
import type { WorkflowActions } from '../hooks/use-workflow-actions';
import { RestatementPanel } from '../restatement/restatement-panel';
import { SlaPanel } from '../sla/sla-panel';
import { BridgeReviewPanel } from '../workflow/bridge-review-panel';
import { ReviewCorrection } from '../workflow/review-correction';
import { WorkflowBar } from '../workflow/workflow-bar';

export interface ReviewSectionProps {
  data: ReconciliationView;
  view: RevisionSelector;
  timezone: string;
  periodId: string;
  onView: (view: RevisionSelector) => void;
  actions: WorkflowActions;
}

/**
 * Review & close as titled cards in today's order (page 10 ruling 21): Approval, the month correction text, the bridge
 * review, stop coding, deadlines (current revision only), the restatement and the production day.
 */
export function ReviewSection({ data, view, timezone, periodId, onView, actions }: ReviewSectionProps) {
  const { isDeclared } = usePeriodRegime(data);
  return (
    <div className="space-y-6">
      <WorkflowBar view={data} shown={view} onShowCurrent={() => onView('current')} actions={actions} />
      <ReviewCorrection view={data} />
      {view === 'current' && (
        <>
          <BridgeReviewPanel view={data} />
          <CodingGatePanel view={data} declared={isDeclared} />
          <SlaPanel view={data} timezone={timezone} />
        </>
      )}
      {data.revision.supersedesId && <RestatementPanel view={data} />}
      <PeriodDayPanel periodId={periodId} />
    </div>
  );
}
