import { useId } from 'react';
import { TimeInput } from './time-input';

/** Why the time field waits (skill §13 rule 15: a dependent control says why it is disabled). */
export const TIME_WAITS_FOR_DATE = 'Choose the date first';

export interface TimeFieldProps {
  /** accessible name, e.g. "Measured from time" */
  label: string;
  /** `HH:MM` or `''` */
  value: string;
  /** a date is chosen: without one the field is disabled and says why */
  hasDate: boolean;
  /** the whole date-time field is disabled: no reason of its own */
  disabled?: boolean;
  required?: boolean;
  compact?: boolean;
  /** receives a valid `HH:MM` only */
  onChange: (time: string) => void;
}

/**
 * The 24-hour time of a {@link DateTimeInput}: the shared {@link TimeInput} (UI review X23: never the browser's 12-hour
 * control). Disabled until a date is chosen; then it carries "Choose the date first" as a tooltip on its wrapper (a
 * disabled input gets no pointer events) and as its accessible description.
 */
export function TimeField({ label, value, hasDate, disabled, required, compact, onChange }: TimeFieldProps) {
  const reasonId = useId();
  const waiting = !disabled && !hasDate;
  return (
    <>
      <TimeInput
        ariaLabel={label}
        value={value}
        disabled={disabled || !hasDate}
        required={required}
        compact={compact}
        title={waiting ? TIME_WAITS_FOR_DATE : undefined}
        aria-describedby={waiting ? reasonId : undefined}
        onChange={onChange}
      />
      {waiting && (
        <span id={reasonId} className="sr-only">
          {TIME_WAITS_FOR_DATE}
        </span>
      )}
    </>
  );
}
