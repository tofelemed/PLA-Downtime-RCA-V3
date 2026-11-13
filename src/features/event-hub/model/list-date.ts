import { formatShortDateTime, type DateDisplayOptions } from '@/lib/dates';
import { toInstant, zonedParts } from '@/lib/dates/zoned-parts';

const MINUTE_MS = 60_000;
const CALENDAR_DAY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * The plant-calendar year of an instant, or of a stored calendar day (`2026-11-30`, read as that day in any zone); null
 * when it is neither.
 */
function plantYear(value: string | number | null | undefined, opts: DateDisplayOptions): string | null {
  const calendar = opts.calendar ?? 'gregorian';
  if (typeof value === 'string' && CALENDAR_DAY.test(value)) return zonedParts(new Date(`${value}T12:00:00Z`), 'UTC', calendar).year;
  const instant = toInstant(value);
  return instant ? zonedParts(instant, opts.timeZone, calendar).year : null;
}

/**
 * Whether a value lies outside the current plant year (`nowIso`), so its short form carries the year (page 14 ruling 7;
 * the RCA lists use the same rule, page 18 ruling 13).
 */
export function withYearOutside(opts: DateDisplayOptions, nowIso: string): (value: string | null | undefined) => boolean {
  const thisYear = plantYear(nowIso, opts);
  return (value) => plantYear(value, opts) !== thisYear;
}

/**
 * The Start column of an event list (page 14 ruling 7, owner date rule): the short plant form "29 Oct 09:30", with the
 * year when the window does not lie in the current plant year (`nowIso`); without a window, when the value is not of
 * this year. The window end is exclusive, so a window ending at a new year's first instant stays in its year.
 */
export function listDateTime(range: { from?: string; to?: string }, opts: DateDisplayOptions, nowIso: string): (iso: string | null | undefined) => string {
  const thisYear = plantYear(nowIso, opts);
  const outside = withYearOutside(opts, nowIso);
  const to = range.to ? Date.parse(range.to) - MINUTE_MS : null;
  const windowed = Boolean(range.from && to !== null && !Number.isNaN(to));
  const inThisYear = windowed && plantYear(range.from, opts) === thisYear && plantYear(to, opts) === thisYear;
  return (iso) => formatShortDateTime(iso, opts, windowed ? !inThisYear : outside(iso));
}
