import { useId } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { isCalendarSystem, isDigitSystem, type CalendarSystem, type DigitSystem } from '@/lib/dates';
import { FormField } from '../shared/form-field';

const CALENDARS: ReadonlyArray<{ value: CalendarSystem; label: string }> = [
  { value: 'gregorian', label: 'Gregorian (e.g. 2026-10-12)' },
  { value: 'persian', label: 'Persian, Jalali / Shamsi (e.g. 1405/07/20)' },
];
const DIGITS: ReadonlyArray<{ value: DigitSystem; label: string }> = [
  { value: 'latin', label: 'Latin digits (0123456789)' },
  { value: 'persian', label: 'Persian digits (۰۱۲۳۴۵۶۷۸۹)' },
];
const HINT = 'How dates and numbers show in this plant; it can be changed later in Plant settings.';

export interface PlantCalendarFieldsProps {
  calendarSystem: CalendarSystem;
  digits: DigitSystem;
  set: (patch: { calendarSystem?: CalendarSystem; digits?: DigitSystem }) => void;
}

/** A new plant's calendar type and digits (S4, owner 10 Dec 2026), Gregorian and Latin pre-selected. */
export function PlantCalendarFields({ calendarSystem, digits, set }: PlantCalendarFieldsProps) {
  const ids = { calendar: useId(), digits: useId() };
  return (
    <>
      <FormField htmlFor={ids.calendar} label="Calendar" hint={HINT} required>
        <Select value={calendarSystem} onValueChange={(value) => isCalendarSystem(value) && set({ calendarSystem: value })}>
          <SelectTrigger id={ids.calendar}><SelectValue /></SelectTrigger>
          <SelectContent>{CALENDARS.map((choice) => <SelectItem key={choice.value} value={choice.value}>{choice.label}</SelectItem>)}</SelectContent>
        </Select>
      </FormField>
      <FormField htmlFor={ids.digits} label="Digits" required>
        <Select value={digits} onValueChange={(value) => isDigitSystem(value) && set({ digits: value })}>
          <SelectTrigger id={ids.digits}><SelectValue /></SelectTrigger>
          <SelectContent>{DIGITS.map((choice) => <SelectItem key={choice.value} value={choice.value}>{choice.label}</SelectItem>)}</SelectContent>
        </Select>
      </FormField>
    </>
  );
}
