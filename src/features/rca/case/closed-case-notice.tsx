import { useId } from 'react';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { StatusIcon } from '@/lib/icons';
import { CLOSED_CASE_NOTICE, CLOSED_REASON, READ_ONLY_REASON } from '../model/closed-case';
import { useCaseWorkspace } from './case-context';

/**
 * The lock label at the end of the label row (P03 D5; rca-sme invariant 14 "locks say why"): an RCA writer on a closed
 * investigation reads "Closed: read only" (Reopen… is in the header), a reader "Read only"; the reason on hover and focus.
 * Nothing for a writer on an open investigation.
 */
export function CaseLockChip() {
  const { closed, canWrite } = useCaseWorkspace();
  const reasonId = useId();
  if (canWrite && !closed) return null;
  const reason = canWrite ? CLOSED_REASON : READ_ONLY_REASON;
  return (
    <>
      {/* focusable so keyboard users reach the reason that a pointer gets on hover (design system §13 rule 15) */}
      <StatusBadge tone="neutral" icon={StatusIcon.locked} tabIndex={0} title={reason} aria-describedby={reasonId} data-testid="case-lock">
        {canWrite ? CLOSED_CASE_NOTICE : 'Read only'}
      </StatusBadge>
      <span id={reasonId} className="sr-only">
        {reason}
      </span>
    </>
  );
}
