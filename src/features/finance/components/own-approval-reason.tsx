import { SEPARATION_OF_DUTIES_HINT, type ApprovalAccess } from '@/features/auth/approval-gate';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';

/**
 * The author's reason beside a disabled "Approve…" (page 55 rulings 9, 11, 13, F16): shown on screen, not only on
 * hover; the button points at it with `reasonId`.
 */
export function OwnApprovalReason({ id, access }: { id: string; access: ApprovalAccess }) {
  return <DisabledReason id={id} reason={access === 'own' ? SEPARATION_OF_DUTIES_HINT : null} />;
}
