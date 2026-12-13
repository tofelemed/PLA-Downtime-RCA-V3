import { formatShortDateRange, type CalendarDisplayOptions } from '@/lib/dates';
import type { CustomWindow, GlobalWindow } from './global-window-store';
import { windowPresetOf, type WindowPresetKey } from './window-presets';

const HOUR_MS = 3_600_000;

/**
 * The instant the window ends: now, or as many window lengths earlier as it is stepped back (offset 0 is now).
 * Pages pass it as their `now`, so their own minute-stable rolling bounds stay as they were.
 */
export function windowEnd(key: WindowPresetKey, offset: number, now: number): number {
  return now - Math.max(0, offset) * windowPresetOf(key).hours * HOUR_MS;
}

/** One string per header window: a page compares it to notice a header change (and drop its URL range). */
export function windowSignature(window: GlobalWindow): string {
  return window.custom ? `custom:${window.custom.from}:${window.custom.to}` : `${window.key}:${window.offset}`;
}

/** "12 – 20 Nov 2026": the picked production days in the plant calendar and digits. */
export function customRangeText(custom: Pick<CustomWindow, 'start' | 'end'>, opts: CalendarDisplayOptions): string {
  return formatShortDateRange(custom.start, custom.end, opts);
}
