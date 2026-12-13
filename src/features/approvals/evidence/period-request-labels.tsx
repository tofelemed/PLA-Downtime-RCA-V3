import type { ApprovalItem } from '@/api/v2/types/approvals';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { approvalStateText } from '../approval-state-cell';
import { reasonLineOf } from '../model/approval-reason-line';
import { requesterText } from '../model/request-line';
import { useApprovalDates } from '../use-approval-dates';
import { useOwnRequestWarning } from '../use-own-request-warning';

/**
 * The request of a period review as one row of labels (owner P02): who asked (with the SuperAdmin's own-request "!"),
 * when, the role that decides and the request's own words.
 */
export function PeriodRequestLabels({ item }: { item: ApprovalItem }) {
  const { shortDateTime } = useApprovalDates();
  const own = useOwnRequestWarning(item);
  const roles = approvalStateText(item).roles;
  const reason = reasonLineOf(item);
  return (
    <div className="flex flex-wrap items-center gap-2" data-testid="approval-request-facts">
      <span className="inline-flex items-center gap-1.5">
        <StatusBadge tone="neutral">Requested by {requesterText(item)}</StatusBadge>
        {own && <WarnGlyph text={own} testId="approval-own-request" />}
      </span>
      <StatusBadge tone="neutral">Created {shortDateTime(item.createdAt)}</StatusBadge>
      {roles && <StatusBadge tone="neutral">Approved by {roles}</StatusBadge>}
      {reason && (
        <StatusBadge tone="neutral" data-testid="approval-reason-line">
          {reason}
        </StatusBadge>
      )}
    </div>
  );
}
