import { formatShortDate, formatShortDateTime, isoDateToJalali, utcToPlantLocal, type CalendarPreference } from '@/lib/dates';

/** The plant zone, the display calendar and the server's production day today (`clock.operationalDate`; null while it loads). */
export interface BudgetDateContext {
  timeZone: string;
  pref: CalendarPreference;
  today: string | null;
}

/** The year of a plant date in the display calendar (`1405` on a Persian plant). */
function displayYearOf(date: string, pref: CalendarPreference): string {
  if (pref.calendar !== 'persian') return date.slice(0, 4);
  const jalali = isoDateToJalali(date);
  return jalali ? String(jalali.jy) : date.slice(0, 4);
}

/**
 * Short plant-form dates of a budget (page 38 ruling 19): "13 Oct 02:30", "10 Feb 2027" — the year only when the
 * instant is not in the current plant year, the year of the server's production day today (Task 1.8b); with the
 * clock not yet known the year is always shown. Display only; no business date is computed.
 */
function needsYear(iso: string, ctx: BudgetDateContext): boolean {
  if (!ctx.today) return true;
  return displayYearOf(utcToPlantLocal(iso, ctx.timeZone).slice(0, 10), ctx.pref) !== displayYearOf(ctx.today, ctx.pref);
}

/** An instant on the plant clock: "13 Oct 02:30", or "1 Jan 2027 03:30" outside the current plant year. */
export function budgetInstant(iso: string, ctx: BudgetDateContext): string {
  return formatShortDateTime(iso, { timeZone: ctx.timeZone, ...ctx.pref }, needsYear(iso, ctx));
}

/** The plant day of an instant: "10 Feb", or "10 Feb 2027" outside the current plant year. */
export function budgetDay(iso: string, ctx: BudgetDateContext): string {
  return formatShortDate(utcToPlantLocal(iso, ctx.timeZone).slice(0, 10), ctx.pref, needsYear(iso, ctx));
}
