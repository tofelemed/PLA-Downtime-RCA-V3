import { addCalendarDays, formatShortDateRange, utcToPlantLocal, type DateDisplayOptions } from '@/lib/dates';

/** The plant day (`YYYY-MM-DD`) of an instant. */
const plantDayOf = (iso: string, timeZone: string) => utcToPlantLocal(iso, timeZone).slice(0, 10);

/**
 * The last included day of `[from, to)`: when both bounds sit at the same plant clock time (whole days from 00:00
 * or whole production days from the plant's day start, e.g. 06:00), the day before `to`'s date; otherwise the
 * plant day of `to` less a millisecond.
 */
function lastDayOf(window: { from: string; to: string }, timeZone: string): string {
  const from = utcToPlantLocal(window.from, timeZone);
  const to = utcToPlantLocal(window.to, timeZone);
  if (from.slice(10) === to.slice(10)) return addCalendarDays(to.slice(0, 10), -1);
  return plantDayOf(new Date(Date.parse(window.to) - 1).toISOString(), timeZone);
}

/**
 * A half-open window `[from, to)` as its inclusive plant days in the short form, "2 Sep – 30 Nov 2026" (owner date
 * rule; rulings 21.9, 23.12): a window ending at a day boundary (local midnight or the production day start) does
 * not name the next day. The plant calendar and digits apply.
 */
export function plantDaysText(window: { from: string; to: string }, opts: DateDisplayOptions): string {
  return formatShortDateRange(plantDayOf(window.from, opts.timeZone), lastDayOf(window, opts.timeZone), opts);
}
