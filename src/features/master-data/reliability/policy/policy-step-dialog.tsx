import type { ErrorMessage } from '@/features/ux-kit/errors/error-message';
import { Button } from '@/features/ux-kit/controls/button';
import { DialogShell } from '@/features/ux-kit/controls/dialog-shell';
import { BackdateOverlapList } from '@/features/policy-backdate/backdate-overlap-list';
import { SaveFailureAlert } from '@/features/ux-kit/save-result';
import { StepForm, useSteps, type FormStep, type StepOutcome, type StepsState } from '@/features/ux-kit/step-form';
import { DRAFT_LINE } from './stop-policy-help';
import type { PolicyRecord } from './use-policy-record';

export interface PolicyStepDialogProps {
  /** "Stop detection: new version" */
  title: string;
  testId: string;
  /** the steps, the last one the review */
  steps: readonly FormStep[];
  submitLabel: string;
  submitting: boolean;
  onSubmit: () => void;
  record: PolicyRecord;
  /** "Back to the form" opens the step holding the refused field */
  refusedStep?: (failure: unknown) => number;
  /** codes worded for a plant-wide policy */
  context?: Readonly<Record<string, ErrorMessage>>;
  onClose: () => void;
}

interface OutcomeInput {
  record: PolicyRecord;
  state: StepsState;
  refusedStep: (failure: unknown) => number;
  context?: Readonly<Record<string, ErrorMessage>>;
  onClose: () => void;
}

/** Sent: what was sent and where it applies once approved. Refused: the server's reason and the way back to the field. */
function outcomeOf({ record, state, refusedStep, context, onClose }: OutcomeInput): StepOutcome | null {
  if (record.sent) {
    return { kind: 'success', title: record.sent.title, detail: record.sent.message, actions: <Button type="button" onClick={onClose}>Close</Button> };
  }
  if (record.failure === null) return null;
  const back = () => {
    const step = refusedStep(record.failure);
    record.clearFailure();
    state.goTo(step);
  };
  const detail = (
    <div className="space-y-2 text-foreground">
      <SaveFailureAlert error={record.failure} context={context} />
      <BackdateOverlapList error={record.failure} />
    </div>
  );
  return { kind: 'error', title: 'The version was not sent', detail, actions: <Button type="button" onClick={back}>Back to the form</Button> };
}

/**
 * A new policy version as a step form in a dialog (owner 14 Dec 2026): the steps, the review, then the success screen
 * ("Sent for approval") or the failure screen with the way back to the refused field. The two-person rule is the
 * subtitle; the server decides.
 */
export function PolicyStepDialog({ title, testId, steps, submitLabel, submitting, onSubmit, record, refusedStep = () => 0, context, onClose }: PolicyStepDialogProps) {
  const state = useSteps(steps.length);
  const outcome = outcomeOf({ record, state, refusedStep, context, onClose });
  return (
    <DialogShell open onOpenChange={(open) => !open && !submitting && onClose()} size="md" title={title} subtitle={DRAFT_LINE} testId={testId}>
      <StepForm framed={false} testId={`${testId}-steps`} steps={steps} state={state} submitLabel={submitLabel} onSubmit={onSubmit} submitting={submitting} onCancel={onClose} outcome={outcome} />
    </DialogShell>
  );
}
