import { useId, useRef, useState, type ReactNode } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { RequiredMarker } from '@/features/ux-kit/form-field';

export interface ReasonConfirmProps {
  /** label of the button that opens the dialog; none when the dialog is controlled (`open`, e.g. from a More menu) */
  trigger?: ReactNode;
  triggerTestId?: string;
  triggerVariant?: 'outline' | 'ghost' | 'default' | 'secondary';
  /** opt-in: a fixed trigger size; left out, the trigger takes the size of its place (owner 14 Dec 2026) */
  triggerSize?: 'default' | 'sm';
  /** opt-in: controlled usage without a trigger (a menu item opens it) */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  disabled?: boolean;
  /** opt-in (page 58): the id of the reason shown beside a disabled trigger (`DisabledReason`) */
  describedBy?: string;
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  /** resolves when the command succeeded (closes the dialog); rejects to keep it open */
  onConfirm: (reason: string) => Promise<unknown>;
  /** shown inside the dialog, e.g. the refusal of the last attempt */
  children?: ReactNode;
  /** opt-in: the server's length limits of the trimmed reason (e.g. a plant-rule reject: 3–500) */
  reasonLength?: { min: number; max: number };
}

/** Why the trimmed reason cannot be sent yet: empty, or outside the server's limits; null when it can. */
function reasonProblem(trimmed: string, limits: ReasonConfirmProps['reasonLength']): string | null {
  if (!trimmed) return 'Enter a reason.';
  if (limits && trimmed.length < limits.min) return `Enter at least ${limits.min} characters.`;
  if (limits && trimmed.length > limits.max) return `Use at most ${limits.max} characters (${trimmed.length} now).`;
  return null;
}

/**
 * A workflow command that needs a reason: the reason is a required field of its confirmation dialog, focused on open.
 * The trigger has the default 40 px button size, level with the Approve beside it (UI review 57.7).
 */
export function ReasonConfirm(props: ReasonConfirmProps) {
  const { trigger, triggerTestId, triggerVariant = 'outline', triggerSize, disabled, describedBy, title, description, confirmLabel, destructive, onConfirm, children, reasonLength } = props;
  const [reason, setReason] = useState('');
  const id = useId();
  const problem = reasonProblem(reason.trim(), reasonLength);
  // shown once something was typed: an empty field is already marked required
  const shownProblem = reason && problem ? problem : null;
  const field = useRef<HTMLTextAreaElement>(null);
  return (
    <ConfirmDialog
      initialFocus={field}
      open={props.open}
      onOpenChange={props.onOpenChange}
      trigger={
        trigger === undefined ? undefined : (
          <Button variant={triggerVariant} size={triggerSize} data-testid={triggerTestId} disabled={disabled} aria-describedby={describedBy}>
            {trigger}
          </Button>
        )
      }
      title={title}
      description={description}
      confirmLabel={confirmLabel}
      destructive={destructive}
      confirmDisabled={problem !== null}
      onConfirm={() => onConfirm(reason.trim()).then(() => setReason(''))}
    >
      <div className="space-y-1">
        <Label htmlFor={id}>Reason<RequiredMarker /></Label>
        <Textarea ref={field} id={id} rows={3} data-testid="wf-reason" value={reason} onChange={(e) => setReason(e.target.value)} aria-invalid={shownProblem ? true : undefined} aria-describedby={shownProblem ? `${id}-problem` : undefined} />
        {shownProblem && (
          <p id={`${id}-problem`} className="text-xs text-muted-foreground" data-testid="wf-reason-problem">
            {shownProblem}
          </p>
        )}
      </div>
      {children}
    </ConfirmDialog>
  );
}
