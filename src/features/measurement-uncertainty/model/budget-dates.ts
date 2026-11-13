import { currentPlantMonth, formatShortDate, formatShortDateTime, utcToPlantLocal, type CalendarPreference } from '@/lib/dates';

/**
 * Short plant-form dates of a budget (page 38 ruling 19): "13 Oct 02:30", "10 Feb 2027" — the year only when the
 * instant is not in the current plant year. Display only; no business date is computed.
 */
const plantYearOf = (iso: string, timeZone: string, pref: CalendarPreference, at?: Date) =>
  currentPlantMonth(timeZone, pref.calendar, at ?? new Date(iso)).slice(0, 4);

const needsYear = (iso: string, timeZone: string, pref: CalendarPreference) => plantYearOf(iso, timeZone, pref) !== plantYearOf(iso, timeZone, pref, new Date());

/** An instant on the plant clock: "13 Oct 02:30", or "1 Jan 2027 03:30" outside the current plant year. */
export function budgetInstant(iso: string, timeZone: string, pref: CalendarPreference): string {
  return formatShortDateTime(iso, { timeZone, ...pref }, needsYear(iso, timeZone, pref));
}

/** The plant day of an instant: "10 Feb", or "10 Feb 2027" outside the current plant year. */
export function budgetDay(iso: string, timeZone: string, pref: CalendarPreference): string {
  return formatShortDate(utcToPlantLocal(iso, timeZone).slice(0, 10), pref, needsYear(iso, timeZone, pref));
}
