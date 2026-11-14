import { useId } from 'react';
import { useDecideSourceAuthorityVersion } from '@/api/v2/queries/source-authority';
import type { SourceAuthorityVersionView } from '@/api/v2/types/source-authority';
import { approvalAccess, SEPARATION_OF_DUTIES_HINT } from '@/features/auth/approval-gate';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useCurrentUserId } from '@/features/auth/use-current-user-id';
import { ReasonConfirm } from '@/features/plan-dashboard/workflow/reason-confirm';
import { ApproveButton } from '@/features/ux-kit/approve-button';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';

/**
 * Approve / reject a draft source priority version (production accounting, never its author; page 58 rulings 16–18).
 * Approve is the block's primary, "Reject…" outline. On the author's own draft both are disabled, with the
 * separation-of-duties reason visible beside them; a SuperAdmin author may decide. Approval puts the version in force
 * from now; periods already calculated keep their version until recalculated.
 */
export function VersionActions({ version }: { version: SourceAuthorityVersionView }) {
  const { canApproveSourceAuthority, isSuperAdmin } = useCapabilities();
  const userId = useCurrentUserId();
  const decide = useDecideSourceAuthorityVersion();
  const reasonId = useId();
  if (version.state !== 'proposed') return null;
  const access = approvalAccess(canApproveSourceAuthority, version.createdBy, userId, isSuperAdmin);
  if (access === 'hidden') return null;
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <ApproveButton access={access} reasonId={reasonId} disabled={decide.isPending} data-testid="authority-approve" onClick={() => void decide.submit({ id: version.id, decision: 'approve' }).catch(() => undefined)}>
          Approve version {version.version}
        </ApproveButton>
        <ReasonConfirm
          trigger="Reject…"
          triggerTestId="authority-reject"
          disabled={decide.isPending || access !== 'allowed'}
          describedBy={access === 'own' ? reasonId : undefined}
          title="Reject this version?"
          description="The author sees your reason; the version in force stays as it is."
          confirmLabel="Reject version"
          destructive
          onConfirm={(reason) => decide.submit({ id: version.id, decision: 'reject', reason })}
        />
        <DisabledReason id={reasonId} reason={access === 'own' ? SEPARATION_OF_DUTIES_HINT : null} />
      </div>
      {decide.error !== null && <FriendlyErrorAlert error={decide.error} title="The decision was not saved" />}
    </div>
  );
}
