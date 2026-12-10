import type { PlanVersionView, PlanView } from '@/api/v2/types/plans';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { Section } from '@/features/ux-kit/page-layout';
import { planApprovalHelp } from '../model/plan-page-help';
import { approvedOtherThan } from '../model/plan-version-facts';
import { ApprovePlanVersion } from './approve-plan-version';
import { PlanReviewNote } from './plan-review-note';
import { SubmitPlanVersion } from './submit-plan-version';

export interface ApprovalCardProps {
  plan: PlanView;
  version: PlanVersionView;
  history: readonly PlanVersionView[];
  timezone: string;
  /** a generation started beside the blocked Approve */
  onGenerationAccepted?: (jobId: string) => void;
}

/**
 * The Approval card of an open version (page 34 rulings 11, 12, 17): the review state first, then "Submit for approval"
 * (plan writers, drafts), "Approve version n…" and "Return to author…" (manager approvers). Read-only roles see the
 * review state only.
 */
export function ApprovalCard({ plan, version, history, timezone, onGenerationAccepted }: ApprovalCardProps) {
  const { canWritePlans } = useCapabilities();
  return (
    <Section framed title="Approval" help={planApprovalHelp({ approvalReasonKept: version.approvalReason !== undefined })} attributes={{ 'data-testid': 'approval-card' }}>
      <div className="space-y-3">
        <PlanReviewNote plan={plan} version={version} timezone={timezone} />
        {canWritePlans && <SubmitPlanVersion version={version} timezone={timezone} />}
        <ApprovePlanVersion version={version} timezone={timezone} supersedes={approvedOtherThan(version, history)} onGenerationAccepted={onGenerationAccepted} />
      </div>
    </Section>
  );
}
