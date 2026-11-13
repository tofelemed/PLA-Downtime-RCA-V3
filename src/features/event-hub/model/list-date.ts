import { formatShortDateTime, type DateDisplayOptions } from '@/lib/dates';
import { toInstant, zonedParts } from '@/lib/dates/zoned-parts';

const MINUTE_MS = 60_000;

/** The plant-calendar year of an instant; null when it is not one. */
function plantYear(value: string | number | null | undefined, opts: DateDisplayOptions): string | null {
  const instant = toInstant(value);
  return instant ? zonedParts(instant, opts.timeZone, opts.calendar ?? 'gregorian').year : null;
}

/**
 * The Start column of an event list (page 14 ruling 7, owner date rule): the short plant form "29 Oct 09:30", with the
 * year when the window does not lie in the current plant year (`nowIso`); without a window, when the value is not of
 * this year. The window end is exclusive, so a window ending at a new year's first instant stays in its year.
 */
export function listDateTime(range: { from?: string; to?: string }, opts: DateDisplayOptions, nowIso: string): (iso: string | null | undefined) => string {
  const thisYear = plantYear(nowIso, opts);
  const to = range.to ? Date.parse(range.to) - MINUTE_MS : null;
  const windowed = Boolean(range.from && to !== null && !Number.isNaN(to));
  const inThisYear = windowed && plantYear(range.from, opts) === thisYear && plantYear(to, opts) === thisYear;
  return (iso) => formatShortDateTime(iso, opts, windowed ? !inThisYear : plantYear(iso, opts) !== thisYear);
}
