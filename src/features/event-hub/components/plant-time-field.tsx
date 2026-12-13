import { Button } from '@/features/ux-kit/controls/button';
import { DateTimeInput } from '@/features/ux-kit/date-inputs';
import { plantLocalToUtc, useCalendarPreference, utcToPlantLocal } from '@/lib/dates';
import type { EventFormValues } from '../model/event-form';
import type { EventFormState } from '../hooks/use-event-form';
import { useEventHubEnv } from '../use-event-hub-env';

export interface PlantTimeFieldProps {
  field: 'startLocal' | 'endLocal' | 'plannedEndLocal';
  label: string;
  form: Pick<EventFormState, 'values' | 'errors' | 'setField'>;
  /** E-L7: a "Now" button fills the current plant time on click (never a silent default) */
  withNow?: boolean;
  /** opt-in (fix round 31.4): an empty slot of Now's width, so this line's date and time line up with a line that has Now */
  nowSlot?: boolean;
  required?: boolean;
}

/** Now's width, shared by the button and the empty slot of the line under it. */
const NOW_WIDTH = 'w-16 shrink-0';

/**
 * A plant-clock date and time (tenant calendar); the form keeps the wall-clock text it always had. Its message goes to the
 * shared date entry (danger border, described controls, page 31 ruling 8); the zone is named once on the Time label; the
 * date is sized to its characters (owner 13 Dec 2026: inputs fit their content); "Now" ends the field's line in a column of
 * its own, and a line without it can keep that column empty (`nowSlot`).
 */
export function PlantTimeField({ field, label, form, withNow = false, nowSlot = false, required = false }: PlantTimeFieldProps) {
  const env = useEventHubEnv();
  const preference = useCalendarPreference();
  const value = plantLocalToUtc(form.values[field], env.timezone);
  const set = (iso: string | null) => form.setField(field, utcToPlantLocal(iso, env.timezone) as EventFormValues[typeof field]);
  return (
    <div className="flex flex-wrap items-end gap-2" data-testid={`field-${field}`}>
      <div className="min-w-0">
        <DateTimeInput label={label} required={required} value={value} timeZone={env.timezone} calendar={preference.calendar} error={form.errors[field] ?? null} onChange={set} compact />
      </div>
      {withNow && (
        <Button type="button" variant="secondary" className={`px-0 ${NOW_WIDTH}`} data-testid={`now-${field}`} onClick={() => set(new Date().toISOString())}>
          Now
        </Button>
      )}
      {!withNow && nowSlot && <span aria-hidden="true" className={NOW_WIDTH} data-testid={`now-slot-${field}`} />}
    </div>
  );
}
