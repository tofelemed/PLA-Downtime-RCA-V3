import { Button } from '@/features/ux-kit/controls/button';
import { describeError, FieldMessageList, SupportReference } from '@/features/ux-kit/errors';
import { EVENT_MESSAGES } from '@/features/ux-kit/errors/messages-events';
import type { StepOutcome } from '@/features/ux-kit/step-form';
import { EVENT_FORM_FIELDS } from '../model/event-form-help';

export interface SavedOutcomeProps {
  mode: 'create' | 'edit';
  /** the saved event in one line ("HDPE Extruder 1 · Stop from 17 Oct 08:00") */
  line: string;
  onOpen: () => void;
  /** the secondary way on: a new event after a create, the event list after an edit */
  onNext: () => void;
}

/** The end of a saved form: what was saved, "Open event" (primary) and "New event" / "All events" (secondary). */
export function savedOutcome({ mode, line, onOpen, onNext }: SavedOutcomeProps): StepOutcome {
  return {
    kind: 'success',
    title: mode === 'create' ? 'Event created' : 'Event saved',
    detail: line,
    actions: (
      <>
        <Button type="button" onClick={onOpen}>
          Open event
        </Button>
        <Button type="button" variant="secondary" onClick={onNext}>
          {mode === 'create' ? 'New event' : 'All events'}
        </Button>
      </>
    ),
  };
}

/** The end of a refused save: the refusal in the events' words (page 31 ruling 19), its refused fields, and Back. */
export function refusedOutcome(error: unknown, onBack: () => void): StepOutcome {
  const friendly = describeError(error, EVENT_MESSAGES, EVENT_FORM_FIELDS);
  return {
    kind: 'error',
    title: friendly.title,
    detail: (
      <div data-testid="form-refusal" data-code={friendly.reference?.code ?? undefined}>
        <p>{friendly.message}</p>
        <FieldMessageList fieldMessages={friendly.fieldMessages} />
        <SupportReference reference={friendly.reference} className="mt-2" />
      </div>
    ),
    actions: (
      <Button type="button" variant="secondary" onClick={onBack}>
        Back
      </Button>
    ),
  };
}
