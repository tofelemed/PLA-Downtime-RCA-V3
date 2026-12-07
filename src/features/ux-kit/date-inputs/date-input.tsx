import { type ReactNode, useId } from 'react';
import type { WeekStart } from '@/api/v2/types/administration';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { type CalendarSystem, useCalendarPreference } from '@/lib/dates';
import { describedBy } from './described-by';
import { FieldMessages } from './field-messages';
import { RequiredMarker } from '../form-field';
import { PersianDateField } from './persian-date-field';
import { CalendarPopover, type CalendarPopoverProps } from './calendar-popover';
import { WithTrailing } from './with-trailing';

/** The calendar button beside the field (see {@link CalendarPopover}). */
export interface CalendarPickerOptions {
  /** defaults to the acting plant's week start */
  weekStart?: WeekStart;
  /** the date the calendar opens on while the field is empty; defaults to today on the plant clock */
  fallbackDate?: string;
}

/** Props of {@link DateInput}. Dates are ISO `YYYY-MM-DD` whatever calendar is shown. */
export interface DateInputProps {
  id?: string;
  label: string;
  /** shows `label` only to assistive technology (as `aria-label`) */
  hideLabel?: boolean;
  /** `YYYY-MM-DD` or `''` */
  value: string;
  /** receives `YYYY-MM-DD`, or `''` when cleared */
  onChange: (isoDate: string) => void;
  /** defaults to the tenant preference (`useCalendarPreference()`) */
  calendar?: CalendarSystem;
  /** inclusive ISO bounds */
  min?: string;
  max?: string;
  disabled?: boolean;
  required?: boolean;
  /** an error owned by the caller, shown under the field */
  error?: string | null;
  /**
   * typed in the plant date format in every calendar (default, X25); `false` opts out to the browser's native picker,
   * which shows the browser's locale, so a caller that opts out says why
   */
  textEntry?: boolean;
  /** the calendar button that opens a month grid in the plant calendar (default on, X25); `false` hides it */
  calendarPicker?: CalendarPickerOptions | false;
  /** a 36 px field and button, for toolbars where every control is h-9 */
  compact?: boolean;
}

/**
 * A date field in the tenant calendar, typed in the plant format whatever the browser's locale (X25): `YYYY-MM-DD`, or
 * `YYYY/MM/DD` for Jalali (`persian`), with a calendar button. Always emits an ISO date, so models and payloads stay
 * Gregorian.
 */
export function DateInput({ id, label, hideLabel = false, calendar, error, textEntry = true, calendarPicker, compact, ...field }: DateInputProps) {
  const preference = useCalendarPreference();
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const shown = calendar ?? preference.calendar;
  const ariaLabel = hideLabel ? label : undefined;
  const trailing = calendarButton(calendarPicker, { label, value: field.value, onSelect: field.onChange, calendar: shown, disabled: field.disabled, compact });
  return (
    <div className="space-y-1">
      {!hideLabel && <FieldLabel htmlFor={inputId} label={label} required={field.required} />}
      {shown === 'persian' || textEntry ? (
        <PersianDateField id={inputId} ariaLabel={ariaLabel} error={error} calendar={shown} trailing={trailing} compact={compact} {...field} />
      ) : (
        <NativeDateField id={inputId} ariaLabel={ariaLabel} error={error} trailing={trailing} compact={compact} {...field} />
      )}
    </div>
  );
}

/** The calendar button, on unless the caller passes `false` (X25). */
function calendarButton(picker: CalendarPickerOptions | false | undefined, props: Omit<CalendarPopoverProps, 'weekStart' | 'fallbackDate'>): ReactNode {
  if (picker === false) return null;
  return <CalendarPopover {...props} {...picker} />;
}

function FieldLabel({ htmlFor, label, required }: { htmlFor: string; label: string; required?: boolean }) {
  return (
    <Label htmlFor={htmlFor}>
      {label}
      {required && <RequiredMarker />}
    </Label>
  );
}

type NativeDateFieldProps = Omit<DateInputProps, 'label' | 'hideLabel' | 'calendar' | 'id' | 'calendarPicker' | 'compact'> & {
  id: string;
  ariaLabel?: string;
  trailing?: ReactNode;
  compact?: boolean;
};

function NativeDateField({ id, value, onChange, ariaLabel, error, trailing, compact, ...rest }: NativeDateFieldProps) {
  const hintId = useId();
  const errorId = useId();
  const messages = { hintId, errorId, error };
  return (
    <div>
      <WithTrailing trailing={trailing}>
        <Input
          id={id}
          type="date"
          className={compact ? 'h-9' : undefined}
          value={value}
          aria-label={ariaLabel}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy(messages)}
          onChange={(event) => onChange(event.target.value)}
          {...rest}
        />
      </WithTrailing>
      <FieldMessages {...messages} />
    </div>
  );
}
