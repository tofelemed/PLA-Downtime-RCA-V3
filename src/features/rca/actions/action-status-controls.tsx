import { useRef, useState, type ReactNode } from 'react';
import { useUpdateRcaAction, useVerifyRcaAction } from '@/api/v2/queries/rca-commands';
import type { RcaActionView } from '@/api/v2/types/rca';
import { Button } from '@/features/ux-kit/controls/button';
import { Textarea } from '@/components/ui/textarea';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { FormField } from '@/features/ux-kit/form-field';
import { RCA_ACTION_STATUS_LABELS } from '@/features/ux-kit/labels/rca-labels';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { RcaErrorAlert } from '../components/rca-error-alert';
import { ACTION_STATUSES, asActionStatus, type ActionStatus } from '../model/action-queue-filters';
import { statusChoices } from '../model/action-access';
import { verificationLabel, verificationTone } from '../model/rca-labels';
import { ActionStatusBadge } from './action-status-badge';
import { useActionAccess } from './use-action-access';
import { useCanWriteRca } from './use-can-write-rca';

export const CANCEL_REASON_MAX = 2000;

interface CancelDialogProps {
  action: RcaActionView;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (reason: string) => Promise<unknown>;
  error: unknown;
}

/** F-9: cancelling asks why (required here, sent as `cancelReason`; the server records who and when). */
function CancelActionDialog({ action, open, onOpenChange, onConfirm, error }: CancelDialogProps) {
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
      <FormField id={id} label="Reason for cancelling" required hint="Kept with the action, with who cancelled it and when.">
        <Textarea ref={field} id={id} rows={3} value={reason} maxLength={CANCEL_REASON_MAX} onChange={(e) => setReason(e.target.value)} />
      </FormField>
      {error ? <RcaErrorAlert error={error} /> : null}
    </ConfirmDialog>
  );
}

/** The verification state, or the verdict once evaluated, in the tone and glyph of one map (page 19 ruling 10, QA M2). */
function VerificationBadge({ action }: { action: RcaActionView }) {
  const tone = verificationTone(action);
  return (
    <StatusBadge tone={tone} icon={toneIcon(tone)} data-testid="verification-status">
      {verificationLabel(action)}
    </StatusBadge>
  );
}

interface StatusSelectProps {
  action: RcaActionView;
  onChange: (status: ActionStatus) => void;
}

/** The status select: every status for writers; the owner who is not a writer gets open and in progress only. */
function StatusSelect({ action, onChange }: StatusSelectProps) {
  const access = useActionAccess(action);
  return (
    <select className="h-8 rounded-md border border-input bg-background px-2 text-[13px] max-md:h-10" aria-label={`Status of ${action.title}`} value={action.status} onChange={(e) => onChange(asActionStatus(e.target.value) ?? 'open')}>
      {statusChoices(ACTION_STATUSES, access, action.status).map((status) => (
        <option key={status} value={status}>
          {RCA_ACTION_STATUS_LABELS[status]}
        </option>
      ))}
    </select>
  );
}

/**
 * The head line's controls of one action (page 19 ruling 34): the status — a select when the user may change it, else a
 * badge, never a disabled select — the verification badge, "Verify now" when due (writers), then `end` (Edit). Cancel
 * asks for a reason first. The owner who is not an RCA writer moves it between open and in progress (the server checks it).
 */
export function ActionStatusControls({ action, end }: { action: RcaActionView; end?: ReactNode }) {
  const canWriteRca = useCanWriteRca();
  const access = useActionAccess(action);
  const update = useUpdateRcaAction();
  const verify = useVerifyRcaAction();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const submit = (status: ActionStatus) => void update.submit({ action, body: { status } }).catch(() => null);
  const setStatus = (status: ActionStatus) => (status === 'cancelled' ? setConfirmCancel(true) : submit(status));
  const cancel = (cancelReason: string) => update.submit({ action, body: { status: 'cancelled', cancelReason } });
  const canChange = access.canWork || canWriteRca;
  return (
    <>
      {canChange ? <StatusSelect action={action} onChange={setStatus} /> : <ActionStatusBadge status={action.status} testId="action-status" />}
      <VerificationBadge action={action} />
      {action.verificationStatus === 'due' && canWriteRca && (
        <Button size="sm" disabled={verify.isPending} onClick={() => void verify.submit(action).catch(() => null)} data-testid="verify-action">
          Verify now
        </Button>
      )}
      {end}
      {update.error || verify.error ? (
        <div className="basis-full">
          <RcaErrorAlert error={update.error ?? verify.error} />
        </div>
      ) : null}
      <CancelActionDialog action={action} open={confirmCancel} onOpenChange={setConfirmCancel} onConfirm={cancel} error={update.error} />
    </>
  );
}
