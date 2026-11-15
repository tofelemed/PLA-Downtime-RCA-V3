import { useEffect, useState } from 'react';
import type { CalendarSystem } from '@/lib/dates';
import { plantToday } from '@/lib/dates/zoned-time';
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
  /** opt-in (page 59): the legend is read by assistive technology only; the fields keep "<label> date" / "<label> time" */
  hideLegend?: boolean;
}

/** Built like a FormField label: inline text on the parent's line, so it sits level with the labels beside it. */
function DateTimeLegend({ label, required, hidden }: { label: string; required?: boolean; hidden?: boolean }) {
  return (
    <legend className={hidden ? 'sr-only' : undefined}>
      <span className="text-sm font-medium leading-none">
        {label}
        {required && <RequiredMarker />}
      </span>
    </legend>
  );
}

/**
 * Date (tenant calendar) plus 24-hour time on the plant clock, converted DST-safely to UTC. Both are typed in the plant
 * format whatever the browser's locale (UI review X23): the date as the band date fields (`YYYY-MM-DD`, or `YYYY/MM/DD`
 * on a Jalali plant) with a calendar button that opens on the field's date, else today on the plant clock; the time as
 * `HH:MM`. Picking a date without a time means 00:00; until a date is chosen the time says "Choose the date first".
 */
export function DateTimeInput({ label, value, timeZone, onChange, calendar, disabled, required, error, compact, hideLegend }: DateTimeInputProps) {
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
    <fieldset className={hideLegend ? undefined : 'space-y-1'} disabled={disabled}>
      <DateTimeLegend label={label} required={required} hidden={hideLegend} />
      <div className="flex flex-wrap items-start gap-2">
        {/* a compact date is sized to its 10 characters, so the time sits right after its calendar button */}
        <div className={compact ? 'shrink-0' : 'min-w-[10rem] flex-1'}>
          <DateInput
            label={`${label} date`}
            hideLabel
            value={local.date}
            calendar={calendar}
            disabled={disabled}
            required={required}
            error={error}
            compact={compact}
            textEntry
            calendarPicker={{ fallbackDate: plantToday(timeZone) }}
            onChange={(date) => update({ date, time: date ? local.time : '' })}
          />
        </div>
        <TimeField label={`${label} time`} value={local.time} hasDate={Boolean(local.date)} disabled={disabled} required={required} compact={compact} onChange={(time) => update({ ...local, time })} />
      </div>
    </fieldset>
  );
}
