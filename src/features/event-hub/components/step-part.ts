import type { ProductionEventView } from '@/api/v2/types/events';
import type { EventFormState } from '../hooks/use-event-form';
import type { SourceOverrides } from '../hooks/use-source-overrides';

/** What every step of the event form reads: the form, create or edit, the stored event and the source's locks. */
export interface StepPartProps {
  form: EventFormState;
  mode: 'create' | 'edit';
  /** edit: the stored event; null on a new event */
  event: ProductionEventView | null;
  overrides: SourceOverrides;
}
