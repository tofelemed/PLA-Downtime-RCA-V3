import type { ProductionEventView } from '@/api/v2/types/events';
import type { EventFormState } from '../hooks/use-event-form';
import { useSourceOverrides, type SourceOverrides } from '../hooks/use-source-overrides';
import type { EventFormStepKey } from '../model/event-form-steps';
import { DetailsStep } from './details-step';
import { EventStep } from './event-step';
import { ReasonStep } from './reason-step';
import { TimeStep } from './time-step';

export interface EventFormFieldsProps {
  form: EventFormState;
  mode: 'create' | 'edit';
  /** which step's fields; the review step has its own component */
  step: Exclude<EventFormStepKey, 'review'>;
  /** edit: the stored event (its stored duration is shown read-only) */
  event?: ProductionEventView | null;
  /** the form's source locks, shared by every step; an isolated render keeps its own */
  overrides?: SourceOverrides;
}

const STEPS = { event: EventStep, time: TimeStep, details: DetailsStep, reason: ReasonStep } as const;

/**
 * The fields of one step of the event form (owner 13 Dec 2026: step-wise; unit, type and asset first). E-5: fields the
 * source owns stay locked until their section's Override; a source-owned interval is read only.
 */
export function EventFormFields({ form, mode, step, event = null, overrides }: EventFormFieldsProps) {
  const own = useSourceOverrides(event, form);
  const Step = STEPS[step];
  return <Step form={form} mode={mode} event={event} overrides={overrides ?? own} />;
}
