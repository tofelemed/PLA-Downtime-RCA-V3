/** ISO weekdays (Monday 1 … Sunday 7), the stored form of a plant's weekend days. */
export const ISO_WEEKDAYS = [
  { iso: 1, name: 'Monday', short: 'Mon' },
  { iso: 2, name: 'Tuesday', short: 'Tue' },
  { iso: 3, name: 'Wednesday', short: 'Wed' },
  { iso: 4, name: 'Thursday', short: 'Thu' },
  { iso: 5, name: 'Friday', short: 'Fri' },
  { iso: 6, name: 'Saturday', short: 'Sat' },
  { iso: 7, name: 'Sunday', short: 'Sun' },
] as const;

/** Why seven weekend days are refused (B-1.6 e): a plant needs a working day; no weekend at all is allowed. */
export const NO_WORKING_DAY = 'Leave at least one working day';

/** The refusal of a weekend choice, or null when it leaves a working day. */
export function weekendError(days: readonly number[]): string | null {
  return days.length >= ISO_WEEKDAYS.length ? NO_WORKING_DAY : null;
}

/** "Thursday, Friday", or "No weekend". */
export function weekendWords(days: readonly number[]): string {
  const names = ISO_WEEKDAYS.filter((day) => days.includes(day.iso)).map((day) => day.name);
  return names.length ? names.join(', ') : 'No weekend';
}

/** The days with `iso` ticked or not, distinct, in ISO order. */
export function withDay(days: readonly number[], iso: number, ticked: boolean): number[] {
  const rest = days.filter((day) => day !== iso);
  return (ticked ? [...rest, iso] : rest).sort((a, b) => a - b);
}
