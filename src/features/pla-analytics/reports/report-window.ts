import { HOUR_MS, rollingWindow } from '@/api/v2/queries/time-window';
import { windowKeyOf, windowPresetOf, type WindowPresetKey } from '@/features/ux-kit/global-window';
import type { PlantDay } from '@/api/v2/types/plant-clock';
import { snapToProductionDays } from '../model/window-range';

const DAY_HOURS = 24;
/** The URL parameters of a range picked on the page (owner P01 D2: it overrides the header window on this page). */
export const CUSTOM_RANGE_PARAMS = ['from', 'to', 'window'] as const;

/**
 * A range picked on the page: dates in the URL that no header preset names (`window=dates`, an older page's `90d`, or a
 * link with dates only). A header preset in `window=` is the header's own window, so its dates are not a custom range.
 */
export function isCustomRange(params: URLSearchParams): boolean {
  return Boolean(params.get('from') && params.get('to')) && windowKeyOf(params.get('window')) === null;
}

/**
 * The header window for Reports (owner P01 D2; DECISIONS 2026-10-19): the preset ending at `end`, as the whole
 * production days that ended by then, cut by the server (24 h = the last whole production day). Falls back to the
 * rolling bounds when the server's days do not reach back that far.
 */
export function headerWindowBounds(key: WindowPresetKey, end: number, days: readonly PlantDay[] | undefined): { from: string; to: string } {
  const hours = windowPresetOf(key).hours;
  const rolling = rollingWindow(hours * HOUR_MS, end);
  if (!days) return rolling;
  return snapToProductionDays(rolling.to, Math.max(1, Math.round(hours / DAY_HOURS)), days) ?? rolling;
}

/** The URL without a page range: the header window applies again. */
export function withoutCustomRange(params: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams(params);
  for (const name of CUSTOM_RANGE_PARAMS) next.delete(name);
  return next;
}
