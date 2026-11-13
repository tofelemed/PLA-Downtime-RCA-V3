import { formatShortDateRange, utcToPlantLocal, type DateDisplayOptions } from '@/lib/dates';

/** The plant day (`YYYY-MM-DD`) of an instant. */
const plantDayOf = (iso: string, timeZone: string) => utcToPlantLocal(iso, timeZone).slice(0, 10);

/**
 * A half-open window `[from, to)` as its inclusive plant days in the short form, "2 Sep – 30 Nov 2026" (owner date
 * rule; rulings 21.9, 23.12): the last day is the plant day of `to` less a millisecond, so a window ending at a local
 * midnight does not name the next day. The plant calendar and digits apply.
 */
export function plantDaysText(window: { from: string; to: string }, opts: DateDisplayOptions): string {
  const lastInstant = new Date(Date.parse(window.to) - 1).toISOString();
  return formatShortDateRange(plantDayOf(window.from, opts.timeZone), plantDayOf(lastInstant, opts.timeZone), opts);
}
