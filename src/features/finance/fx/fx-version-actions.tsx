import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { useFxTransition } from '@/api/v2/queries/valuation';
import type { FxRateView } from '@/api/v2/types/valuation';
import { approvalAccess } from '@/features/auth/approval-gate';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useCurrentUserId } from '@/features/auth/use-current-user-id';
import { ApproveButton } from '@/features/ux-kit/approve-button';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { useToast } from '@/hooks/use-toast';
import { FinanceRefusalAlert } from '../components/finance-refusal-alert';
import { OwnApprovalReason } from '../components/own-approval-reason';

/** "Supersede": close the one approved predecessor of the pair at this version's start. */
function SupersedeChoice({ checked, onChange }: { checked: boolean; onChange: (on: boolean) => void }) {
  const id = useId();
  return (
    <div className="flex items-center gap-2">
      <Checkbox id={id} checked={checked} onCheckedChange={(on) => onChange(on === true)} data-testid="fx-supersede" />
      <Label htmlFor={id}>End the approved rate it overlaps at this rate's start</Label>
    </div>
  );
}

/** One transition of a rate behind its confirmation: run it, toast, and keep a refusal inside the open dialog. */
function useFxCommand(rate: FxRateView) {
  const transition = useFxTransition();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) transition.reset();
  };
  const run = async (action: 'approve' | 'retire', supersede?: boolean) => {
    await transition.submit({ id: rate.id, action, supersede });
    toast({ title: `${rate.fromCurrency} → ${rate.toCurrency} version ${rate.version} ${action === 'approve' ? 'approved' : 'retired'}` });
  };
  const refusal = transition.error ? <FinanceRefusalAlert error={transition.error} /> : null;
  return { open, setOpen, onOpenChange, run, refusal };
}

/**
 * "Approve…" of one exchange-rate draft (the version card's head, page 55 ruling 13, F21), after a confirmation with the
 * supersede choice. The server decides who may (403) and whether it overlaps an approved version of the pair (409, the
 * conflicting versions listed in the dialog). Only finance approvers see it (SME V1); the author sees it disabled with
 * the reason beside it.
 */
export function FxApproveAction({ rate }: { rate: FxRateView }) {
  const { canApproveValuation, isSuperAdmin } = useCapabilities();
  const access = approvalAccess(canApproveValuation, rate.createdBy, useCurrentUserId(), isSuperAdmin);
  const command = useFxCommand(rate);
  const [supersede, setSupersede] = useState(false);
  const reasonId = useId();
  if (rate.state !== 'draft' || !canApproveValuation) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-2" data-testid="fx-actions">
      <ApproveButton access={access} size="sm" reasonId={reasonId} onClick={() => command.setOpen(true)} data-testid="fx-approve">
        Approve…
      </ApproveButton>
      <OwnApprovalReason id={reasonId} access={access} />
      <ConfirmDialog
        open={command.open}
        onOpenChange={command.onOpenChange}
        title={`Approve 1 ${rate.fromCurrency} = ${rate.rate} ${rate.toCurrency}?`}
        description="Valuation uses the approved rate for losses inside its validity. Approving queues a recalculation of the periods of its months; approved periods get a change proposal."
        confirmLabel="Approve rate"
        onConfirm={() => command.run('approve', supersede)}
      >
        <SupersedeChoice checked={supersede} onChange={setSupersede} />
        {command.refusal}
      </ConfirmDialog>
    </span>
  );
}

/**
 * "Retire…" of one exchange rate, apart at the version card's foot (ruling 13, F21) in the outline look, as on units,
 * assets, the approval page and profiles (UI review 55.6); the confirmation keeps its destructive "Retire rate".
 */
export function FxRetireAction({ rate }: { rate: FxRateView }) {
  const { canApproveValuation } = useCapabilities();
  const command = useFxCommand(rate);
  if (rate.state === 'retired' || !canApproveValuation) return null;
  return (
    <div className="flex justify-end border-t pt-3" data-testid="fx-retire-foot">
      <Button variant="outline" data-variant="outline" size="sm" onClick={() => command.setOpen(true)} data-testid="fx-retire">
        Retire…
      </Button>
      <ConfirmDialog
        open={command.open}
        onOpenChange={command.onOpenChange}
        title={`Retire version ${rate.version}?`}
        description="A retired rate is no longer used for valuation. It stays in the history and cannot be approved again."
        confirmLabel="Retire rate"
        destructive
        onConfirm={() => command.run('retire')}
      >
        {command.refusal}
      </ConfirmDialog>
    </div>
  );
}
