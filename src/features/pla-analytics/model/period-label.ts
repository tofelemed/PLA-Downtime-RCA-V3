import { formatShortDate, formatTime, type CalendarPreference } from '@/lib/dates';

/**
 * A period in one line on the plant calendar: `17 Oct C · 22:00` (plant short date, shift, plant start time; page 6
 * ruling 12) — the year only for a list whose window crosses a year (`withYear`), no nested brackets; the zone is the
 * page's, given once in its header.
 */
export function periodLabel(row: { localDate: string; shiftName: string | null; utcStart: string }, timeZone: string, pref: CalendarPreference, withYear = false): string {
  const date = [formatShortDate(row.localDate, pref, withYear), row.shiftName].filter(Boolean).join(' ');
  return `${date} · ${formatTime(row.utcStart, { timeZone, ...pref })}`;
}
