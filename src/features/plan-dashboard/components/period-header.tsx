import type { ReconciliationView } from '@/api/v2/types/reconciliation';
import { useUserNames } from '@/features/ux-kit/labels';
import { WarningNote } from '@/features/ux-kit/report-look/warning-note';
import { staleReasonText } from '../model/stale-reason';
import { MonthLockBanner } from './month-lock-banner';

export interface PeriodHeaderProps {
  view: ReconciliationView;
}

/**
 * The notes directly under the workflow strip, on every tab (page 10 ruling 9): inputs changed after submission, the
 * returned reason of a draft, and the month lock — one note look, today's words. Nothing on a clean period. The stale
 * reason names its trigger once, in words (UI review 10.3, X21).
 */
export function PeriodHeader({ view }: PeriodHeaderProps) {
  const revision = view.revision;
  const users = useUserNames(revision.rejectedBy ? [revision.rejectedBy] : []);
  const returned = revision.rejectReason && revision.lifecycle === 'draft';
  const what = staleReasonText(revision.staleReason);
  const reason = what ? ` (${what})` : '';
  return (
    <div className="space-y-2 empty:hidden" data-testid="period-notes">
      {revision.isStale && <WarningNote lead={`Inputs changed after submission${reason}:`}>recompute and resubmit.</WarningNote>}
      {returned && (
        <WarningNote lead={`Returned by ${users.nameOf(revision.rejectedBy)}:`} testId="reject-reason">
          {revision.rejectReason}
        </WarningNote>
      )}
      <MonthLockBanner monthClose={view.monthClose} />
    </div>
  );
}
