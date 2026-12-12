import type { ApprovalItem } from '@/api/v2/types/approvals';
import { Section } from '@/features/ux-kit/page-layout';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { ApprovalRefusal } from './approval-eligibility';
import { ApprovalFact } from './approval-facts';
import { approvalStateText } from './approval-state-cell';
import { InlineDecision } from './inline/inline-decision';
import type { OnDecided } from './inline/use-decided-when';
import { reasonLineOf } from './model/approval-reason-line';
import { requesterText } from './model/request-line';
import { useApprovalDates } from './use-approval-dates';
import { useOwnRequestWarning } from './use-own-request-warning';

/** Who asked (with the SuperAdmin's own-request "!"), when, which role decides, and the request's own words. */
function RequestFacts({ item }: { item: ApprovalItem }) {
  const { shortDateTime } = useApprovalDates();
  const own = useOwnRequestWarning(item);
  const roles = approvalStateText(item).roles;
  const reason = reasonLineOf(item);
  return (
    <dl className="space-y-2 text-sm" data-testid="approval-request-facts">
      <ApprovalFact term="Requested by">
        <span className="inline-flex items-center gap-2">
          {requesterText(item)}
          {own && <WarnGlyph text={own} testId="approval-own-request" />}
        </span>
      </ApprovalFact>
      <ApprovalFact term="Created">{shortDateTime(item.createdAt)}</ApprovalFact>
      {roles && <ApprovalFact term="Approval role">{roles}</ApprovalFact>}
      {reason && <ApprovalFact term="Request"><span data-testid="approval-reason-line">{reason}</span></ApprovalFact>}
    </dl>
  );
}

/**
 * "Your decision": the request as short facts, the refused decisions when there are any, then the decisions or the
 * workflow's own form, unchanged. The server applies separation of duties and every rule again on deciding.
 */
export function ApprovalDecisionCard({ item, onDecided }: { item: ApprovalItem; onDecided: OnDecided }) {
  return (
    <Section framed title="Your decision" attributes={{ 'data-testid': 'approval-eligibility', 'data-can-decide': String(item.canDecide) }}>
      <div className="space-y-4">
        <RequestFacts item={item} />
        <ApprovalRefusal item={item} />
        <InlineDecision item={item} onDecided={onDecided} />
      </div>
    </Section>
  );
}
