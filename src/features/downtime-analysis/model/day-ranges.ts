import { addCalendarDays, formatShortDateRange, type CalendarDisplayOptions } from '@/lib/dates';

/** Consecutive runs of production days (`YYYY-MM-DD`), each as its first and last day. */
function runsOf(localDates: readonly string[]): Array<{ start: string; end: string }> {
  const days = [...new Set(localDates)].sort();
  const runs: Array<{ start: string; end: string }> = [];
  for (const day of days) {
    const last = runs[runs.length - 1];
    if (last && addCalendarDays(last.end, 1) === day) last.end = day;
    else runs.push({ start: day, end: day });
  }
  return runs;
}

/**
 * The days of a calendar-basis unit as short ranges (page 13 ruling 18): consecutive production days collapse into one
 * range, runs are joined by ", " — "13 – 16 Oct 2026, 6 – 11 Nov 2026"; one day reads once. Formatting of the day list
 * the report sends, in the plant calendar and digits; no figure.
 */
export function dayRangesText(localDates: readonly string[], pref: CalendarDisplayOptions): string {
  return runsOf(localDates)
    .map((run) => formatShortDateRange(run.start, run.end, pref))
    .join(', ');
}
