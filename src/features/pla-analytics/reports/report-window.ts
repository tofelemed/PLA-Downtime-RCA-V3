import { presetBounds, presetMonthsOf, windowKeyOf, windowPresetOf, type GlobalWindow, type PlantMonthClock, type WindowBounds } from '@/features/ux-kit/global-window';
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

/** The plant clock and the server's recent production days (Reports) the header window is cut by. */
export interface HeaderWindowPlant {
  clock?: PlantMonthClock | null;
  /** the server's production days, oldest first; absent on the PLA pages (rolling bounds) */
  days?: readonly PlantDay[];
}

/**
 * Whole months as the server cuts the days (Reports): from the start of the server day the month start falls in, to the
 * end of the last whole production day ended by the window's end; null when the days do not reach back that far.
 */
function snapMonthsToDays(bounds: WindowBounds, days: readonly PlantDay[]): WindowBounds | null {
  const from = Date.parse(bounds.from);
  const first = days.find((day) => Date.parse(day.start) <= from && from < Date.parse(day.end));
  const ended = days.filter((day) => Date.parse(day.end) <= Date.parse(bounds.to));
  const last = ended.at(-1);
  if (!first || !last || Date.parse(last.end) <= Date.parse(first.start)) return null;
  return { from: first.start, to: last.end };
}

/**
 * The header window's bounds (owner P01 D2) from the shared `presetBounds`: month presets are whole plant months (owner
 * 14 Dec 2026), day presets rolling. With the server's production days (Reports, DECISIONS 2026-10-19) they are whole
 * production days that ended by the window's end (24 h = the last whole production day); when the days do not reach
 * back that far the unsnapped bounds stay.
 */
export function headerWindowBounds(header: Pick<GlobalWindow, 'key' | 'offset'>, now: number, plant: HeaderWindowPlant = {}): WindowBounds {
  const bounds = presetBounds(header, now, plant.clock);
  if (!plant.days) return bounds;
  if (plant.clock && presetMonthsOf(header.key) !== null) return snapMonthsToDays(bounds, plant.days) ?? bounds;
  const count = Math.max(1, Math.round(windowPresetOf(header.key).hours / DAY_HOURS));
  return snapToProductionDays(bounds.to, count, plant.days) ?? bounds;
}

/** The URL without a page range: the header window applies again. */
export function withoutCustomRange(params: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams(params);
  for (const name of CUSTOM_RANGE_PARAMS) next.delete(name);
  return next;
}
