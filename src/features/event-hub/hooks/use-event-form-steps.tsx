import type { ProductionEventView } from '@/api/v2/types/events';
import { useSteps, type FormStep, type StepsState } from '@/features/ux-kit/step-form';
import { EventFormFields } from '../components/event-form-fields';
import { ReviewStep } from '../components/review-step';
import { validateEventForm, type FieldErrors } from '../model/event-form';
import { EVENT_FORM_STEPS, firstErrorStep, stepErrors } from '../model/event-form-steps';
import { useEventHubEnv } from '../use-event-hub-env';
import type { EventFormState } from './use-event-form';
import { useSourceOverrides } from './use-source-overrides';

export interface UseEventFormStepsOptions {
  form: EventFormState;
  event: ProductionEventView | null;
  interval: { from: string; to: string | null } | null;
  nothingToSave: boolean;
}

/**
 * The event form's five steps (Event, Time, Details, Reason, Review) over one form and one set of source locks. Next
 * runs the form's own checks on the step's fields: a message lands on its field and the step stays; the checks
 * themselves are the ones Save always ran. `goToFirstError` opens the first step with a message after a refused save.
 */
export function useEventFormSteps({ form, event, interval, nothingToSave }: UseEventFormStepsOptions) {
  const env = useEventHubEnv();
  const mode = event ? 'edit' : 'create';
  const steps = useSteps(EVENT_FORM_STEPS.length);
  const overrides = useSourceOverrides(event, form);
  const items: FormStep[] = EVENT_FORM_STEPS.map(({ key, label }) => ({
    key,
    label,
    content:
      key === 'review' ? (
        <ReviewStep form={form} mode={mode} event={event} overrides={overrides} interval={interval} nothingToSave={nothingToSave} />
      ) : (
        <EventFormFields form={form} mode={mode} step={key} event={event} overrides={overrides} />
      ),
  }));
  const next = () => {
    const own = stepErrors(validateEventForm(form.values, mode, env.timezone), EVENT_FORM_STEPS[steps.current].key);
    if (Object.keys(own).length > 0) {
      form.setErrors((current) => ({ ...current, ...own }));
      return;
    }
    steps.next();
  };
  const state: StepsState = { ...steps, next };
  const goToFirstError = (errors: FieldErrors) => {
    const at = firstErrorStep(errors);
    if (at !== null) steps.goTo(at);
  };
  return { steps: items, state, goToFirstError };
}
