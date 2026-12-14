import type { FieldErrors } from './profile-form';

/** The steps of the calendar version form (owner 14 Dec 2026), in order. */
export const CALENDAR_STEPS = [
  { key: 'calendar', label: 'Calendar' },
  { key: 'shifts', label: 'Shifts' },
  { key: 'days', label: 'Holidays & exclusions' },
  { key: 'review', label: 'Review' },
] as const;

export type CalendarStepKey = (typeof CALENDAR_STEPS)[number]['key'];

const LIST_NAMES: Readonly<Record<string, { step: CalendarStepKey; noun: string }>> = {
  shiftTemplates: { step: 'shifts', noun: 'Shift' },
  holidays: { step: 'days', noun: 'Holiday' },
  exclusions: { step: 'days', noun: 'Exclusion' },
};

/** The step holding a field (`operationalDayStart`, `shiftTemplates.0.name`, `holidays.1.date` …); the calendar step otherwise. */
export function calendarStepOf(key: string): CalendarStepKey {
  return LIST_NAMES[key.split('.')[0]]?.step ?? 'calendar';
}

/** The step index of the first refused or missing field, or null when no field is named. */
export function calendarStepIndexOf(keys: readonly string[]): number | null {
  if (keys.length === 0) return null;
  const indexes = keys.map((key) => CALENDAR_STEPS.findIndex((step) => step.key === calendarStepOf(key)));
  return Math.min(...indexes);
}

/** "Shift 2: Enter a name" for a row's field, the message alone for a field of the calendar or the shift list itself. */
function errorLine(key: string, message: string): string {
  const [list, index] = key.split('.');
  const named = LIST_NAMES[list];
  if (!named || index === undefined) return message;
  return `${named.noun} ${Number(index) + 1}: ${message}`;
}

/** Why a step's Next is closed: its first missing or invalid field, said with its row; null when the step is complete. */
export function calendarStepBlockedReason(step: CalendarStepKey, errors: FieldErrors): string | null {
  const first = Object.entries(errors).find(([key]) => step === 'review' || calendarStepOf(key) === step);
  return first ? errorLine(first[0], first[1]) : null;
}
