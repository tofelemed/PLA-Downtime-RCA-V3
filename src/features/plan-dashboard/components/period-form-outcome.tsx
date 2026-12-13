import { Button } from '@/features/ux-kit/controls/button';
import { describeError, FieldMessageList, SupportReference, type ErrorMessage, type FieldVocabulary } from '@/features/ux-kit/errors';
import type { StepOutcome } from '@/features/ux-kit/step-form';

/** The success end of a period form (owner P02): what was saved, its state, and "Open period" (the period at the new row). */
export function savedOutcome(title: string, onOpen: () => void): StepOutcome {
  return {
    kind: 'success',
    title,
    detail: 'Waiting for approval',
    actions: (
      <Button type="button" onClick={onOpen} data-testid="period-form-open">
        Open period
      </Button>
    ),
  };
}

export interface RefusedOutcomeInput {
  error: unknown;
  /** the form's own words per refusal code (`ADJUSTMENT_MESSAGES`, `DISPOSITION_MESSAGES`) */
  messages: Readonly<Record<string, ErrorMessage>>;
  /** the form's field words (never "Evidence ref") */
  fields: FieldVocabulary;
  onBack: () => void;
}

/** The refusal end: the server's reason in the form's words, the refused fields, the support reference, and "Back to edit". */
export function refusedOutcome({ error, messages, fields, onBack }: RefusedOutcomeInput): StepOutcome {
  const friendly = describeError(error, messages, fields);
  return {
    kind: 'error',
    title: friendly.title,
    detail: (
      <div data-testid="form-refusal">
        <p>{friendly.message}</p>
        <FieldMessageList fieldMessages={friendly.fieldMessages} />
        <SupportReference reference={friendly.reference} className="mt-2" />
      </div>
    ),
    actions: (
      <Button type="button" variant="secondary" onClick={onBack} data-testid="period-form-back">
        Back to edit
      </Button>
    ),
  };
}
