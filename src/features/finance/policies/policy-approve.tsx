import { useId, useState } from 'react';
import { useApproveValuationPolicy } from '@/api/v2/queries/valuation';
import type { ValuationPolicyView } from '@/api/v2/types/valuation';
import { approvalAccess } from '@/features/auth/approval-gate';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useCurrentUserId } from '@/features/auth/use-current-user-id';
import { ApproveButton } from '@/features/ux-kit/approve-button';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { BackdateOverlapList } from '@/features/policy-backdate/backdate-overlap-list';
import { useToast } from '@/hooks/use-toast';
import { FinanceRefusalAlert } from '../components/finance-refusal-alert';
import { OwnApprovalReason } from '../components/own-approval-reason';
import { currenciesLabel, type PolicyStatus } from '../model/policy-status';

export interface PolicyApproveProps {
  policy: ValuationPolicyView;
  status: PolicyStatus;
}

/**
 * The finance sign-off of one version (VAL01) after a confirmation. The server checks role, access to
 * the whole plant and separation of duties (403 for the author); a refusal keeps the dialog open with
 * the reason (with the versions it overlaps). Success is a toast; the revaluation it queued stays on the
 * version's page. Only finance approvers see it (SME V1); the author sees it disabled with the reason beside it (F16).
 */
export function PolicyApprove({ policy, status }: PolicyApproveProps) {
  const approve = useApproveValuationPolicy();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const reasonId = useId();
  const { canApproveValuation, isSuperAdmin } = useCapabilities();
  const access = approvalAccess(canApproveValuation, policy.createdBy, useCurrentUserId(), isSuperAdmin);
  if (status !== 'unapproved' || access === 'hidden') return null;
  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) approve.reset();
  };
  return (
    <>
      <ApproveButton access={access} reasonId={reasonId} onClick={() => setOpen(true)} data-testid="policy-approve-start">
        Approve…
      </ApproveButton>
      <OwnApprovalReason id={reasonId} access={access} />
      <ConfirmDialog
        size="md"
        open={open}
        onOpenChange={onOpenChange}
        title={`Approve version ${policy.version}?`}
        description={`Version ${policy.version} (${currenciesLabel(policy)}) becomes the valuation basis from its start. This is the finance sign-off and cannot be undone here. Approving queues a recalculation of the periods from its start; approved periods get a change proposal.`}
        confirmLabel={`Approve version ${policy.version}`}
        onConfirm={async () => {
          await approve.submit({ id: policy.id });
          toast({ title: `Version ${policy.version} approved` });
        }}
      >
        {approve.error ? (
          <>
            <FinanceRefusalAlert error={approve.error} />
            <BackdateOverlapList error={approve.error} />
          </>
        ) : null}
      </ConfirmDialog>
    </>
  );
}
