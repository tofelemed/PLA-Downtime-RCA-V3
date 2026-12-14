import { useDecidePolicyVersion } from '@/api/v2/queries/plant-policies';
import type { PolicyVersionView } from '@/api/v2/types/plant-policies';
import { Button } from '@/features/ux-kit/controls/button';
import { approvalAccess } from '@/features/auth/approval-gate';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useCurrentUserId } from '@/features/auth/use-current-user-id';
import { ReasonConfirm } from '@/features/plan-dashboard/workflow/reason-confirm';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { canApprovePolicy, POLICY_KINDS } from './model/policy-kinds';
import { policyRejectBody } from './model/policy-form';

/** PolicyVersionRejectDto: the trimmed reason is 3–500 characters. */
const REJECT_REASON_LENGTH = { min: 3, max: 500 };

export interface PolicyVersionActionsProps {
  version: PolicyVersionView;
  /** prepared from a version no longer in force: it can only be rejected (the server answers 409 STALE_DRAFT) */
  stale?: boolean;
}

/**
 * Approve / Reject… of a pending plant-rule draft, for the kind's approvers (D-P6-2). The author sees "Waiting for a
 * second person" and neither control; a SuperAdmin may decide its own draft (owner N3 revised, flagged as
 * self-approved). The server decides every rule again and its refusal is shown as it is.
 */
export function PolicyVersionActions({ version, stale = false }: PolicyVersionActionsProps) {
  const { roles, isSuperAdmin } = useCapabilities();
  const userId = useCurrentUserId();
  const decide = useDecidePolicyVersion();
  if (version.state !== 'proposed') return null;
  const access = approvalAccess(canApprovePolicy(version.kind, roles), version.createdBy, userId, isSuperAdmin);
  if (access === 'hidden') return null;
  if (access === 'own') {
    return (
      <p className="text-sm text-muted-foreground" data-testid="policy-waiting">
        Waiting for a second person
      </p>
    );
  }
  const approve = () => void decide.submit({ id: version.id, decision: 'approve' }).catch(() => undefined);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {!stale && (
          <Button size="sm" onClick={approve} disabled={decide.isPending} data-testid="policy-approve">
            Approve
          </Button>
        )}
        <ReasonConfirm
          trigger="Reject…"
          triggerTestId="policy-reject"
          triggerVariant="secondary"
          triggerSize="sm"
          disabled={decide.isPending}
          title={`Reject ${POLICY_KINDS[version.kind].label} version ${version.version}?`}
          description="The author sees your reason; the version in force stays as it is."
          confirmLabel="Reject version"
          destructive
          reasonLength={REJECT_REASON_LENGTH}
          onConfirm={(reason) => decide.submit({ id: version.id, decision: 'reject', ...policyRejectBody(reason) })}
        />
      </div>
      {decide.error !== null && <FriendlyErrorAlert error={decide.error} title="The decision was not saved" />}
    </div>
  );
}
