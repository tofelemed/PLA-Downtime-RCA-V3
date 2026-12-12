import { useId, useState, type ReactNode } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { Input } from '@/features/ux-kit/controls/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { typedMonthMatches } from '../model/month-label';
import { RequiredMarker } from '@/features/ux-kit/form-field';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';

export interface StepConfirmProps {
  trigger: string;
  testId: string;
  title: string;
  description: string;
  confirmLabel: string;
  /** a reason the server requires (reopen); otherwise the comment is optional */
  textRequired?: boolean;
  disabled?: boolean;
  /** why the step is disabled, shown next to it (QA P-7: a step that is not reachable yet says why) */
  disabledReason?: string | null;
  destructive?: boolean;
  /** an irreversible step: the user types this text (the month as shown) before confirming */
  typedConfirmation?: string;
  /** opt-in: the trigger's look; default outline when `destructive`, else primary (page 37 ruling 13: one primary) */
  emphasis?: 'primary' | 'outline';
  /** opt-in: one more sentence after the description (e.g. the days the close leaves out, page 37 ruling 27) */
  extraDescription?: string | null;
  /** resolves when the step succeeded (closes the dialog); rejects to keep it open */
  onConfirm: (text: string) => Promise<unknown>;
  children?: ReactNode;
}

/** The trigger's look: the caller's emphasis, else outline for a destructive step and primary for the others. */
const lookOf = (emphasis: StepConfirmProps['emphasis'], destructive?: boolean) => emphasis ?? (destructive ? 'outline' : 'primary');

const withExtra = (description: string, extra?: string | null) => (extra ? `${description} ${extra}` : description);

/** A month close step behind a confirmation with a comment (or a required reason). */
export function StepConfirm({ trigger, testId, title, description, confirmLabel, textRequired, disabled, disabledReason, destructive, typedConfirmation, emphasis, extraDescription, onConfirm, children }: StepConfirmProps) {
  const [text, setText] = useState('');
  const [typed, setTyped] = useState('');
  const id = useId();
  const typedMissing = typedConfirmation !== undefined && !typedMonthMatches(typed, typedConfirmation);
  const reason = disabled ? disabledReason : null;
  const look = lookOf(emphasis, destructive);
  return (
    <div className="space-y-1">
    <ConfirmDialog
      trigger={
        <Button id={`close-${testId}`} size="sm" variant={look === 'primary' ? 'default' : 'outline'} data-testid={testId} data-emphasis={look} disabled={disabled} aria-describedby={reason ? `${id}-reason` : undefined}>
          {trigger}
        </Button>
      }
      title={title}
      description={withExtra(description, extraDescription)}
      confirmLabel={confirmLabel}
      destructive={destructive}
      confirmDisabled={(textRequired ? !text.trim() : false) || typedMissing}
      onConfirm={() =>
        onConfirm(text.trim()).then(() => {
          setText('');
          setTyped('');
        })
      }
    >
      {typedConfirmation !== undefined && (
        <div className="space-y-1">
          <Label htmlFor={`${id}-typed`}>
            Type <strong>{typedConfirmation}</strong> to confirm
          </Label>
          <Input id={`${id}-typed`} autoComplete="off" data-testid={`${testId}-confirm`} value={typed} onChange={(e) => setTyped(e.target.value)} />
        </div>
      )}
      <div className="space-y-1">
        <Label htmlFor={id}>{textRequired ? <>Reason<RequiredMarker /></> : 'Comment (optional)'}</Label>
        <Textarea id={id} rows={3} data-testid={`${testId}-text`} value={text} onChange={(e) => setText(e.target.value)} />
      </div>
      {children}
    </ConfirmDialog>
    <DisabledReason id={`${id}-reason`} reason={reason} />
    </div>
  );
}
