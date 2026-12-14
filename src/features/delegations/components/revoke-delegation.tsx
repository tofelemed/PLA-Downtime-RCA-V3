import { useRef, useState } from 'react';
import { useRevokeDelegation } from '@/api/v2/queries/role-delegations';
import type { RoleDelegationView } from '@/api/v2/types/role-delegations';
import { Button } from '@/features/ux-kit/controls/button';
import { Input } from '@/features/ux-kit/controls/input';
import { Label } from '@/components/ui/label';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';

/**
 * End a delegation early with a reason (the delegator, the delegate or a plant administrator; page 61 ruling 6): the
 * confirmation keeps its words, the required reason (40 px) and its disabled reason; the reason field takes focus.
 */
export function RevokeButton({ delegation }: { delegation: RoleDelegationView }) {
  const revoke = useRevokeDelegation();
  const [reason, setReason] = useState('');
  const field = useRef<HTMLInputElement>(null);
  const id = `revoke-reason-${delegation.id}`;
  return (
    <ConfirmDialog
      trigger={
        <Button size="sm" variant="secondary" className="whitespace-nowrap" data-testid="delegation-revoke">
          Revoke…
        </Button>
      }
      title="End this delegation now?"
      description="The delegate loses the role at once; decisions already taken stay recorded."
      confirmLabel="Revoke delegation"
      destructive
      initialFocus={field}
      confirmDisabled={!reason.trim()}
      confirmDisabledReason="Enter the reason."
      onConfirm={() => revoke.submit({ id: delegation.id, reason: reason.trim() }).then(() => undefined)}
    >
      <div className="space-y-1.5">
        <Label htmlFor={id}>Reason</Label>
        <Input ref={field} id={id} data-testid="delegation-revoke-reason" value={reason} onChange={(e) => setReason(e.target.value)} />
      </div>
    </ConfirmDialog>
  );
}
