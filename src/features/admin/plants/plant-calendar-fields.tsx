import { useId } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/features/ux-kit/controls/select';
import { isCalendarSystem, isDigitSystem, type CalendarSystem, type DigitSystem } from '@/lib/dates';
import { FormField } from '../shared/form-field';

export const CALENDARS: ReadonlyArray<{ value: CalendarSystem; label: string }> = [
  { value: 'gregorian', label: 'Gregorian (e.g. 2026-10-12)' },
  { value: 'persian', label: 'Persian, Jalali / Shamsi (e.g. 1405/07/20)' },
];
export const DIGITS: ReadonlyArray<{ value: DigitSystem; label: string }> = [
  { value: 'latin', label: 'Latin digits (0123456789)' },
  { value: 'persian', label: 'Persian digits (۰۱۲۳۴۵۶۷۸۹)' },
];
/** How dates and numbers show in this plant: the fields' hover line (owner 14 Dec 2026: no hint under fields). */
const HOVER = 'How dates and numbers show in this plant; it can be changed later in Plant settings.';

export interface PlantCalendarFieldsProps {
  calendarSystem: CalendarSystem;
  digits: DigitSystem;
  set: (patch: { calendarSystem?: CalendarSystem; digits?: DigitSystem }) => void;
  /** opt-in: the fields' hover line where the create form's does not fit (Plant settings' edit dialog) */
  hover?: string;
  disabled?: boolean;
}

/**
 * A new plant's calendar type and digits (S4, owner 10 Dec 2026), Gregorian and Latin pre-selected; Plant settings
 * edits the saved pair with the same two fields.
 */
export function PlantCalendarFields({ calendarSystem, digits, set, hover = HOVER, disabled }: PlantCalendarFieldsProps) {
  const ids = { calendar: useId(), digits: useId() };
  return (
    <>
      <div title={hover}>
        <FormField htmlFor={ids.calendar} label="Calendar" required>
          <Select value={calendarSystem} disabled={disabled} onValueChange={(value) => isCalendarSystem(value) && set({ calendarSystem: value })}>
            <SelectTrigger id={ids.calendar} className="w-80 max-w-full"><SelectValue /></SelectTrigger>
            <SelectContent>{CALENDARS.map((choice) => <SelectItem key={choice.value} value={choice.value}>{choice.label}</SelectItem>)}</SelectContent>
          </Select>
        </FormField>
      </div>
      <div title={hover}>
        <FormField htmlFor={ids.digits} label="Digits" required>
          <Select value={digits} disabled={disabled} onValueChange={(value) => isDigitSystem(value) && set({ digits: value })}>
            <SelectTrigger id={ids.digits} className="w-64 max-w-full"><SelectValue /></SelectTrigger>
            <SelectContent>{DIGITS.map((choice) => <SelectItem key={choice.value} value={choice.value}>{choice.label}</SelectItem>)}</SelectContent>
          </Select>
        </FormField>
      </div>
    </>
  );
}
