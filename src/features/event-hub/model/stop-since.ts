import { formatShortDateTime, isoDateToJalali, toDigits, utcToPlantLocal, type DateDisplayOptions } from '@/lib/dates';

/** The year of a plant date `YYYY-MM-DD` in the plant calendar. */
function calendarYear(isoDate: string, opts: DateDisplayOptions): number | null {
  if (opts.calendar === 'persian') return isoDateToJalali(isoDate)?.jy ?? null;
  return Number(isoDate.slice(0, 4));
}

/**
 * When a current stop began (page 13 ruling 22, the owner's short form): "Since 19:41" on today's plant date,
 * "Since 23 Oct 19:41" on another day, "Since 30 Dec 2025 22:00" in another year. The plant clock, calendar and
 * digits decide; no zone per value.
 */
export function stopSinceText(startIso: string, nowIso: string, opts: DateDisplayOptions): string {
  const start = utcToPlantLocal(startIso, opts.timeZone);
  const now = utcToPlantLocal(nowIso, opts.timeZone);
  if (!start) return `Since ${formatShortDateTime(startIso, opts)}`;
  const [startDate, startTime] = start.split('T');
  const [today] = now.split('T');
  if (startDate === today) return toDigits(`Since ${startTime}`, opts.digits);
  const otherYear = calendarYear(startDate, opts) !== calendarYear(today ?? '', opts);
  return `Since ${formatShortDateTime(startIso, opts, otherYear)}`;
}
