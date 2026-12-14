import { useRef, useState } from 'react';
import type { RcaActionView } from '@/api/v2/types/rca';
import { Textarea } from '@/components/ui/textarea';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { FormField } from '@/features/ux-kit/form-field';
import { RcaErrorAlert } from '../components/rca-error-alert';

export const CANCEL_REASON_MAX = 2000;

export interface CancelActionDialogProps {
  action: Pick<RcaActionView, 'id' | 'title'>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (reason: string) => Promise<unknown>;
  error: unknown;
}

/** F-9: cancelling asks why (required, sent as `cancelReason`; the server records who and when). */
export function CancelActionDialog({ action, open, onOpenChange, onConfirm, error }: CancelActionDialogProps) {
  const [reason, setReason] = useState('');
  const field = useRef<HTMLTextAreaElement>(null);
  const id = `cancel-reason-${action.id}`;
  const trimmed = reason.trim();
  return (
    <ConfirmDialog
      open={open}
      initialFocus={field}
      onOpenChange={(next) => {
        if (!next) setReason('');
        onOpenChange(next);
      }}
      title={`Cancel "${action.title}"?`}
      description="It counts as finished for closure and is left out of the effectiveness verdict; set it back to open to resume it."
      confirmLabel="Cancel action"
      cancelLabel="Keep action"
      destructive
      confirmDisabled={trimmed === ''}
      confirmDisabledReason="Say why the action is cancelled."
      onConfirm={() => onConfirm(trimmed)}
    >
      <FormField id={id} label="Reason for cancelling" required>
        <Textarea ref={field} id={id} rows={3} value={reason} maxLength={CANCEL_REASON_MAX} onChange={(e) => setReason(e.target.value)} />
      </FormField>
      {error ? <RcaErrorAlert error={error} /> : null}
    </ConfirmDialog>
  );
}
