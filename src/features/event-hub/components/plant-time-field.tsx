import { Button } from '@/components/ui/button';
import { DateTimeInput } from '@/features/ux-kit/date-inputs';
import { useCalendarPreference } from '@/lib/dates';
import type { EventFormValues } from '../model/event-form';
import { plantLocalToUtc, utcToPlantLocal } from '../model/plant-local-time';
import type { EventFormState } from '../hooks/use-event-form';
import { useEventHubEnv } from '../use-event-hub-env';

export interface PlantTimeFieldProps {
  field: 'startLocal' | 'endLocal' | 'plannedEndLocal';
  label: string;
  form: Pick<EventFormState, 'values' | 'errors' | 'setField'>;
  /** E-L7: a "Now" button fills the current plant time on click (never a silent default) */
  withNow?: boolean;
  required?: boolean;
}

/**
 * A plant-clock date and time (tenant calendar); the form keeps the wall-clock text it always had. Its message goes to the
 * shared date entry (danger border, described controls, page 31 ruling 8); the zone is the Time part's hint, once; "Now"
 * ends the field's line and drops under it when the line is full.
 */
export function PlantTimeField({ field, label, form, withNow = false, required = false }: PlantTimeFieldProps) {
  const env = useEventHubEnv();
  const preference = useCalendarPreference();
  const value = plantLocalToUtc(form.values[field], env.timezone);
  const set = (iso: string | null) => form.setField(field, utcToPlantLocal(iso, env.timezone) as EventFormValues[typeof field]);
  return (
    <div className="flex flex-wrap items-end gap-2" data-testid={`field-${field}`}>
      <div className="min-w-0 flex-1">
        <DateTimeInput label={label} required={required} value={value} timeZone={env.timezone} calendar={preference.calendar} error={form.errors[field] ?? null} onChange={set} />
      </div>
      {withNow && (
        <Button type="button" variant="outline" className="h-10" data-testid={`now-${field}`} onClick={() => set(new Date().toISOString())}>
          Now
        </Button>
      )}
    </div>
  );
}
