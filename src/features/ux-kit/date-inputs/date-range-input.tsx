import { useEffect, useState } from 'react';
import type { WeekStart } from '@/api/v2/types/administration';
import { type CalendarSystem, utcToPlantLocal } from '@/lib/dates';
import {
  type InstantRange,
  type LocalDateRange,
  dateRangeError,
  datesFromRange,
  instantRangeError,
  rangeFromDates,
} from './date-input-model';
import { DateInput } from './date-input';
import { DateTimeInput } from './date-time-input';

/** Props of {@link DateRangeInput}: a half-open UTC range `[from, to)`. */
export interface DateRangeInputProps {
  label: string;
  value: InstantRange;
  /** plant IANA zone (never the browser zone) */
  timeZone: string;
  /** receives only ordered ranges; an open side is null */
  onChange: (range: InstantRange) => void;
  /** `date` (default): inclusive start/end days; `datetime`: start and end instants */
  mode?: 'date' | 'datetime';
  calendar?: CalendarSystem;
  disabled?: boolean;
  /** `date` mode: days typed in the plant date format (default; see `DateInput.textEntry`) */
  textEntry?: boolean;
  /** `date` mode: label of the end field (default "To (inclusive)") */
  toLabel?: string;
  /** `date` mode: a calendar button beside each field (default on, X25; `false` hides it) */
  calendarPicker?: boolean;
  /** with `calendarPicker`: first day of the week; defaults to the acting plant's week start */
  weekStart?: WeekStart;
  /** `date` mode: the legend is read by assistive technology only (the fields keep "From" / "To") */
  hideLegend?: boolean;
  /**
   * The fields are toolbar items — h-9 controls sized to their date; the fieldset takes no box (UI review X1). Implies
   * `hideLegend`. `date` mode: From and To share one row that wraps as a unit, never split across the toolbar's rows.
   * `datetime` mode (opt-in, page 59): From and To each stay whole and wrap between them.
   */
  toolbar?: boolean;
  /** The From / To labels are read by assistive technology only (a page band names controls by their values); `datetime` too (page 59) */
  hideFieldLabels?: boolean;
  /**
   * `date` mode, opt-in: the caller's own error for days that are in order (page 43: a window longer than 31 days), shown
   * under the end field with its danger border; the order error wins
   */
  error?: string | null;
}

/**
 * A period on the plant clock. In `date` mode the user picks inclusive days and the range emitted is
 * `[start of first day, start of the day after the last)`. Reversed ranges show an error and are not
 * emitted.
 */
export function DateRangeInput({ mode = 'date', ...props }: DateRangeInputProps) {
  return mode === 'datetime' ? <InstantRangeFields {...props} /> : <DateRangeFields {...props} />;
}

type FieldsProps = Omit<DateRangeInputProps, 'mode'>;

const plantToday = (timeZone: string) => utcToPlantLocal(new Date().toISOString(), timeZone).slice(0, 10);

function DateRangeFields({ label, value, timeZone, onChange, calendar, disabled, textEntry, toLabel = 'To (inclusive)', hideLegend, toolbar, hideFieldLabels, error: ownError, ...picker }: FieldsProps) {
  const [dates, setDates] = useState<LocalDateRange>(() => datesFromRange(value, timeZone));
  useEffect(() => {
    setDates((current) => {
      const emitted = rangeFromDates(current, timeZone);
      const same = emitted.from === value.from && emitted.to === value.to;
      return same ? current : datesFromRange(value, timeZone);
    });
  }, [value, timeZone]);

  const update = (next: LocalDateRange) => {
    setDates(next);
    if (!dateRangeError(next)) onChange(rangeFromDates(next, timeZone));
  };
  const error = dateRangeError(dates) ?? ownError ?? null;
  const common = { calendar, disabled, textEntry, compact: toolbar, hideLabel: hideFieldLabels };
  const pickerOn = (other: string) => ({
    calendarPicker: picker.calendarPicker === false ? (false as const) : { weekStart: picker.weekStart, fallbackDate: other || plantToday(timeZone) },
  });
  return (
    <fieldset className={toolbar ? 'contents' : 'space-y-1'} disabled={disabled}>
      <legend className={hideLegend || toolbar ? 'sr-only' : 'text-sm font-medium leading-none'}>{label}</legend>
      <div className={toolbar ? 'flex flex-nowrap items-start gap-3' : 'flex flex-wrap items-start gap-2'}>
        <DateInput label="From" value={dates.start} onChange={(start) => update({ ...dates, start })} {...common} {...pickerOn(dates.end)} />
        <DateInput
          label={toLabel}
          value={dates.end}
          min={dates.start || undefined}
          error={error}
          onChange={(end) => update({ ...dates, end })}
          {...common}
          {...pickerOn(dates.start)}
        />
      </div>
    </fieldset>
  );
}

function InstantRangeFields({ label, value, timeZone, onChange, calendar, disabled, toolbar, hideFieldLabels }: FieldsProps) {
  const [range, setRange] = useState<InstantRange>(value);
  useEffect(() => {
    setRange((current) => (current.from === value.from && current.to === value.to ? current : value));
  }, [value]);

  const update = (next: InstantRange) => {
    setRange(next);
    if (!instantRangeError(next)) onChange(next);
  };
  const common = { timeZone, calendar, disabled, compact: toolbar, hideLegend: hideFieldLabels };
  return (
    <fieldset className={toolbar ? 'contents' : 'space-y-2'} disabled={disabled}>
      <legend className={toolbar ? 'sr-only' : 'text-sm font-medium leading-none'}>{label}</legend>
      <div className={toolbar ? 'flex flex-wrap items-start gap-3' : 'space-y-2'}>
        <DateTimeInput label="From" value={range.from} onChange={(from) => update({ ...range, from })} {...common} />
        <DateTimeInput
          label="To"
          value={range.to}
          error={instantRangeError(range)}
          onChange={(to) => update({ ...range, to })}
          {...common}
        />
      </div>
    </fieldset>
  );
}
