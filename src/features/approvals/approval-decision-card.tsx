import type { ApprovalItem } from '@/api/v2/types/approvals';
import { Section } from '@/features/ux-kit/page-layout';
import { ApprovalEligibility } from './approval-eligibility';
import { InlineDecision } from './inline/inline-decision';
import type { OnDecided } from './inline/use-decided-when';
import { reasonLineOf } from './model/approval-reason-line';
import { decisionHelp } from './model/detail-help';
import { requestLineOf } from './model/request-line';
import { useApprovalDates } from './use-approval-dates';

/**
 * "Your decision" (page 42 rulings 6–9): who asked, when and who decides; the request's own words where it has them;
 * the separation-of-duties line; then the decisions or the workflow's own form, unchanged.
 */
export function ApprovalDecisionCard({ item, onDecided }: { item: ApprovalItem; onDecided: OnDecided }) {
  const { shortDateTime } = useApprovalDates();
  const reason = reasonLineOf(item);
  return (
    <Section framed title="Your decision" help={decisionHelp(item.kind)} attributes={{ 'data-testid': 'approval-eligibility', 'data-can-decide': String(item.canDecide) }}>
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground" data-testid="approval-request-line">{requestLineOf(item, shortDateTime)}</p>
        {reason && <p className="text-sm" data-testid="approval-reason-line">{reason}</p>}
        <ApprovalEligibility item={item} />
        <InlineDecision item={item} onDecided={onDecided} />
      </div>
    </Section>
  );
}
