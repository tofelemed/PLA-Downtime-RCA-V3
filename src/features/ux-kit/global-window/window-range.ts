import { formatShortDateRange, formatShortDateTime, zonedParts, type DateDisplayOptions } from '@/lib/dates';
import { windowPresetOf, type WindowPresetKey } from './window-presets';

const HOUR_MS = 3_600_000;

/**
 * The instant the window ends: now, or as many window lengths earlier as the header's ‹ stepped back (offset 0 is now).
 * Pages pass it as their `now`, so their own minute-stable rolling bounds stay as they were.
 */
export function windowEnd(key: WindowPresetKey, offset: number, now: number): number {
  return now - Math.max(0, offset) * windowPresetOf(key).hours * HOUR_MS;
}

function plantDateOf(instant: number, timeZone: string): string {
  const parts = zonedParts(new Date(instant), timeZone);
  return `${parts.year}-${parts.month}-${parts.day}`;
}

/** "11 Dec 09:00 – 12 Dec 09:00" for 24 h, "12 Nov – 12 Dec" otherwise, in the plant's zone, calendar and digits. */
export function windowRangeText(key: WindowPresetKey, end: number, opts: DateDisplayOptions): string {
  const start = end - windowPresetOf(key).hours * HOUR_MS;
  if (key === '24h') return `${formatShortDateTime(new Date(start).toISOString(), opts)} – ${formatShortDateTime(new Date(end).toISOString(), opts)}`;
  return formatShortDateRange(plantDateOf(start, opts.timeZone), plantDateOf(end, opts.timeZone), opts);
}
