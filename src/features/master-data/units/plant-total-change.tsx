import { useState } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useRequestPlantTotalChange } from '@/api/v2/queries/unit-plant-total';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';

export interface PlantTotalChangeProps {
  unitId: string;
  counts: boolean;
  readOnly: boolean;
}

const CHANGE_HINT =
  'A change applies from the moment another approver accepts it; closed months keep their totals.';

/**
 * P5 review I7: on a saved unit "Counts in plant total" is read-only; a writer requests the opposite setting with a
 * reason, effective now, and an approver who did not request it accepts it in Approvals (SuperAdmin: itself).
 */
export function PlantTotalChange({ unitId, counts, readOnly }: PlantTotalChangeProps) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const request = useRequestPlantTotalChange();
  const send = () => {
    void request
      .submit({ unitId, countsInPlantTotal: !counts, reason: reason.trim(), effectiveFrom: new Date().toISOString() })
      .then(() => setOpen(false))
      .catch(() => undefined);
  };
  return (
    <div className="space-y-2 sm:col-span-2" data-testid="plant-total-change">
      <p className="text-sm">
        <span className="font-medium">Counts in plant total:</span> {counts ? 'Yes' : 'No'}
      </p>
      <p className="text-xs text-muted-foreground">{CHANGE_HINT}</p>
      {request.isSuccess && !open && <p className="text-sm" role="status">Change sent for approval.</p>}
      {!readOnly && !open && (
        <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
          {counts ? 'Request: leave out of plant total' : 'Request: count in plant total'}
        </Button>
      )}
      {open && (
        <div className="space-y-2">
          <Label htmlFor="plantTotalReason">Why</Label>
          <Textarea id="plantTotalReason" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={2000} />
          {request.isError && <FriendlyErrorAlert error={request.error} title="Could not request the change" />}
          <div className="flex gap-2">
            <Button type="button" size="sm" onClick={send} disabled={reason.trim() === '' || request.isPending}>
              Send for approval
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
