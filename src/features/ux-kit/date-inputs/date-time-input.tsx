import { useEffect, useState } from 'react';
import type { CalendarSystem } from '@/lib/dates';
import { type LocalDateTime, joinInstant, splitInstant } from './date-input-model';
import { DateInput } from './date-input';
import { TimeField } from './time-field';
import { RequiredMarker } from '../form-field';

/** Props of {@link DateTimeInput}: a UTC instant shown and entered on the plant clock. */
export interface DateTimeInputProps {
  label: string;
  /** ISO UTC instant or null */
  value: string | null;
  /** plant IANA zone (never the browser zone) */
  timeZone: string;
  /** receives an ISO UTC instant (`toISOString()` form), or null when the date is cleared */
  onChange: (isoUtc: string | null) => void;
  calendar?: CalendarSystem;
  disabled?: boolean;
  required?: boolean;
  /** an error owned by the caller, shown under the date */
  error?: string | null;
  /** opt-in h-9 date, calendar and time controls (forms of 36 px controls); default height otherwise */
  compact?: boolean;
}

/**
 * Date (tenant calendar) plus 24-hour time on the plant clock, converted DST-safely to UTC.
 * Picking a date without a time means 00:00; until a date is chosen the time says "Choose the date first".
 */
export function DateTimeInput({ label, value, timeZone, onChange, calendar, disabled, required, error, compact }: DateTimeInputProps) {
  const [local, setLocal] = useState<LocalDateTime>(() => splitInstant(value, timeZone));

  useEffect(() => {
    setLocal((current) => (joinInstant(current, timeZone) === value ? current : splitInstant(value, timeZone)));
  }, [value, timeZone]);

  const update = (next: LocalDateTime) => {
    const filled = next.date && !next.time ? { ...next, time: '00:00' } : next;
    setLocal(filled);
    const instant = joinInstant(filled, timeZone);
    if (instant !== value) onChange(instant);
  };

  return (
    <fieldset className="space-y-1" disabled={disabled}>
      {/* built like a FormField label: inline text on the parent's line, so it sits level with the labels beside it */}
      <legend>
        <span className="text-sm font-medium leading-none">
          {label}
          {required && <RequiredMarker />}
        </span>
      </legend>
      <div className="flex flex-wrap items-start gap-2">
        <div className="min-w-[10rem] flex-1">
          <DateInput
            label={`${label} date`}
            hideLabel
            value={local.date}
            calendar={calendar}
            disabled={disabled}
            required={required}
            error={error}
            compact={compact}
            onChange={(date) => update({ date, time: date ? local.time : '' })}
          />
        </div>
        <TimeField label={`${label} time`} value={local.time} hasDate={Boolean(local.date)} disabled={disabled} required={required} compact={compact} onChange={(time) => update({ ...local, time })} />
      </div>
    </fieldset>
  );
}
