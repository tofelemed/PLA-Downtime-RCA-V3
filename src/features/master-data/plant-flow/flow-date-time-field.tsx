import { DateTimeInput } from '@/features/ux-kit/date-inputs';
import { plantLocalToUtc, utcToPlantLocal } from '@/lib/dates';

export interface FlowDateTimeFieldProps {
  /** wrapper test id suffix (`field-<id>`) */
  id: string;
  label: string;
  /** plant wall-clock `YYYY-MM-DDTHH:mm`, or '' (the plant-flow form models) */
  value: string;
  timezone: string;
  onChange: (local: string) => void;
  error?: string;
  /** the field's required mark (the validation is the form's) */
  required?: boolean;
}

/**
 * Date + time on the plant clock for the plant-flow dialogs: the shared `DateTimeInput` at the forms' 40 px (page 48
 * rulings 21–22), its value converted DST-safely between the models' plant-local text and UTC (as `PlantDateTimeField`).
 */
export function FlowDateTimeField({ id, label, value, timezone, onChange, error, required }: FlowDateTimeFieldProps) {
  const iso = value ? plantLocalToUtc(value, timezone) : null;
  return (
    <div data-testid={`field-${id}`}>
      <DateTimeInput
        label={label}
        value={iso}
        timeZone={timezone}
        error={error ?? null}
        required={required}
        onChange={(next) => onChange(next ? utcToPlantLocal(next, timezone) : '')}
      />
    </div>
  );
}
