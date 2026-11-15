import type { LossAccountingVersionView } from '@/api/v2/types/loss-accounting';
import { approvalHref } from '@/features/approvals/approval-links';
import { approvalAccess } from '@/features/auth/approval-gate';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useCurrentUserId } from '@/features/auth/use-current-user-id';
import { ReviewAndDecideLink } from '@/features/plans-profiles-calendars/profiles/version-approve';

/**
 * A proposed loss accounting version is decided on its approval page (UI review 62.8, owner D28), where What changes
 * lists every setting against the version in force: "Review and decide ↗" (the kit's `VersionActions` opt-in link)
 * replaces Approve and Reject… on the card, for every reader who holds the approver role. The approval rules are the
 * server's and unchanged: the author sees the page, and separation of duties applies there.
 */
export function LossAccountingVersionActions({ version }: { version: LossAccountingVersionView }) {
  const { canApproveLossAccounting, isSuperAdmin } = useCapabilities();
  const userId = useCurrentUserId();
  if (version.state !== 'proposed') return null;
  if (approvalAccess(canApproveLossAccounting, version.createdBy, userId, isSuperAdmin) === 'hidden') return null;
  return <ReviewAndDecideLink to={approvalHref({ kind: 'loss-accounting', id: version.id })} />;
}
