import { useId, useState } from 'react';
import { useAdoptBudgetAsTolerance } from '@/api/v2/queries/uncertainty-budgets';
import type { UncertaintyBudgetView } from '@/api/v2/types/uncertainty';
import { Button } from '@/features/ux-kit/controls/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';

export interface AdoptConfirmProps {
  budget: Pick<UncertaintyBudgetView, 'id' | 'expandedUncertainty' | 'uom'>;
  adopt: ReturnType<typeof useAdoptBudgetAsTolerance>;
  disabled: boolean;
  /** the id of the reason shown beside the trigger while it is disabled */
  describedBy?: string;
}

/**
 * "Use as tolerance…" (page 38 ruling 25, Ask 3): today's confirmation with an optional note, sent as the command's
 * `notes` only when filled; the server stores it with the proposed tolerance version, which a second person approves
 * before it applies (C02).
 */
export function AdoptConfirm({ budget, adopt, disabled, describedBy }: AdoptConfirmProps) {
  const format = useNumberFormat();
  const [note, setNote] = useState('');
  const id = useId();
  const notes = note.trim();
  return (
    <ConfirmDialog
      trigger={<Button size="sm" variant="outline" disabled={disabled} aria-describedby={describedBy} data-testid="budget-adopt">Use as tolerance…</Button>}
      title="Make the expanded uncertainty the unit's tolerance?"
      description={`A new reconciliation tolerance version for this unit is sent for approval: absolute, ${format.decimal(budget.expandedUncertainty, 3)} ${budget.uom}. It applies once a second person approves it. Unaccounted figures are still published; periods already calculated keep their version.`}
      confirmLabel="Use as tolerance"
      onConfirm={() => adopt.submit(notes ? { id: budget.id, notes } : { id: budget.id }).then(() => setNote(''))}
    >
      <div className="space-y-1">
        <Label htmlFor={id}>Note (optional)</Label>
        <Textarea id={id} rows={2} maxLength={2000} data-testid="budget-adopt-note" value={note} onChange={(event) => setNote(event.target.value)} />
      </div>
    </ConfirmDialog>
  );
}
