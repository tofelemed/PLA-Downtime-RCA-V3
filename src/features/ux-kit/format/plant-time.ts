import { type CalendarPreference, DEFAULT_CALENDAR_PREFERENCE, formatDateTime, formatTime } from '@/lib/dates';

/**
 * Plant-local time with zone and offset (spec §3.3, I14; D03 Asia/Tehran), on the IANA rules in `Intl`:
 * `06:00 (+04:00 Asia/Dubai)`, with `withDate` `2026-10-09 06:00 (+04:00 Asia/Dubai)`; invalid → "—".
 * Delegates to `@/lib/dates`; a Persian `preference` gives `1405/07/20 10:00 (+03:30 Asia/Tehran)`.
 */
export function formatPlantTime(
  iso: string | null | undefined,
  timezone: string,
  withDate = false,
  preference: CalendarPreference = DEFAULT_CALENDAR_PREFERENCE,
): string {
  const options = { timeZone: timezone, ...preference, withZone: true };
  return withDate ? formatDateTime(iso, options) : formatTime(iso, options);
}
