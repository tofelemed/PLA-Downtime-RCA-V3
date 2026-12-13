import type { ReconciliationView } from '@/api/v2/types/reconciliation';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useUserNames } from '@/features/ux-kit/labels';
import { WarningNote } from '@/features/ux-kit/report-look/warning-note';
import { staleReasonText } from '../model/stale-reason';
import { MonthLockBanner } from './month-lock-banner';

export interface PeriodHeaderProps {
  view: ReconciliationView;
}

/** Inputs changed after submission, worded for who acts: a writer recomputes, everyone else waits for one. */
function StaleNote({ view }: PeriodHeaderProps) {
  const { canWritePeriods } = useCapabilities();
  const what = staleReasonText(view.revision.staleReason);
  const lead = `Inputs changed after submission${what ? ` (${what})` : ''}:`;
  return <WarningNote lead={lead}>{canWritePeriods ? 'recompute and resubmit.' : 'waiting for a writer to recompute.'}</WarningNote>;
}

/**
 * The page's blocking notices only (owner P02): inputs changed after submission (it blocks approval), the returned reason
 * of a draft for its writers, and the month lock on an approved revision (it blocks Reopen). One compact line each;
 * nothing on a clean period. The other states are labels and Close checks rows.
 */
export function PeriodHeader({ view }: PeriodHeaderProps) {
  const { canWritePeriods } = useCapabilities();
  const revision = view.revision;
  const users = useUserNames(revision.rejectedBy ? [revision.rejectedBy] : []);
  const returned = canWritePeriods && revision.rejectReason && revision.lifecycle === 'draft';
  return (
    <div className="space-y-2 empty:hidden" data-testid="period-notes">
      {revision.isStale && <StaleNote view={view} />}
      {returned && (
        <WarningNote lead={`Returned by ${users.nameOf(revision.rejectedBy)}:`} testId="reject-reason">
          {revision.rejectReason}
        </WarningNote>
      )}
      {revision.lifecycle === 'approved' && <MonthLockBanner monthClose={view.monthClose} />}
    </div>
  );
}
