import { useState } from 'react';
import { Textarea } from '@/components/ui/textarea';
import { useRequestPlantTotalChange } from '@/api/v2/queries/unit-plant-total';
import { Button } from '@/features/ux-kit/controls/button';
import { DialogShell } from '@/features/ux-kit/controls/dialog-shell';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { FormField } from '@/features/ux-kit/form-field';
import { StatusBadge } from '@/features/ux-kit/status-badge';

export interface PlantTotalChangeProps {
  unitId: string;
  /** the unit's name, under the dialog's title */
  unitName: string;
  counts: boolean;
  readOnly: boolean;
}

/** The approval rule of the request (two-person; SuperAdmin alone): short under the title, whole on the send button's hover. */
const CHANGE_RULE = 'A change applies from the moment another approver accepts it; closed months keep their totals.';

interface RequestDialogProps extends Pick<PlantTotalChangeProps, 'unitId' | 'unitName' | 'counts'> {
  onClose: () => void;
  request: ReturnType<typeof useRequestPlantTotalChange>;
}

/** The request with its reason, effective now; the same body as before (P5 review I7). */
function RequestDialog({ unitId, unitName, counts, onClose, request }: RequestDialogProps) {
  const [reason, setReason] = useState('');
  const send = () => {
    void request
      .submit({ unitId, countsInPlantTotal: !counts, reason: reason.trim(), effectiveFrom: new Date().toISOString() })
      .then(onClose)
      .catch(() => undefined);
  };
  const footer = (
    <>
      <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
      <Button type="button" onClick={send} disabled={reason.trim() === '' || request.isPending} title={CHANGE_RULE}>Send for approval</Button>
    </>
  );
  return (
    <DialogShell
      open
      onOpenChange={(open) => !open && onClose()}
      title={counts ? 'Leave out of the plant total' : 'Count in the plant total'}
      subtitle={`${unitName} · applies once another approver accepts it`}
      footer={footer}
      testId="plant-total-dialog"
    >
      <div className="space-y-3">
        <FormField id="plantTotalReason" label="Why" required>
          <Textarea id="plantTotalReason" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={2000} />
        </FormField>
        {request.isError && <FriendlyErrorAlert error={request.error} title="Could not request the change" />}
      </div>
    </DialogShell>
  );
}

/**
 * P5 review I7: on a saved unit "Counts in plant total" is read-only; a writer requests the opposite setting with a
 * reason, effective now, and an approver who did not request it accepts it in Approvals (SuperAdmin: itself). The fact
 * reads Yes / No; "Request change" (sm, grey) opens the request dialog; a sent request shows "Sent for approval".
 */
export function PlantTotalChange({ unitId, unitName, counts, readOnly }: PlantTotalChangeProps) {
  const [open, setOpen] = useState(false);
  const request = useRequestPlantTotalChange();
  return (
    <span className="inline-flex flex-wrap items-center gap-2" data-testid="plant-total-change">
      <span>{counts ? 'Yes' : 'No'}</span>
      {request.isSuccess && <StatusBadge tone="warning">Sent for approval</StatusBadge>}
      {!readOnly && (
        <Button type="button" variant="secondary" size="sm" onClick={() => setOpen(true)}>
          Request change
        </Button>
      )}
      {open && <RequestDialog unitId={unitId} unitName={unitName} counts={counts} request={request} onClose={() => setOpen(false)} />}
    </span>
  );
}
