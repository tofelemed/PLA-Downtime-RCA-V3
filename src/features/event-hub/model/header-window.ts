import { presetBounds, windowPresetOf, type GlobalWindow, type PlantMonthClock } from '@/features/ux-kit/global-window';
import { EVENT_WINDOW_LOOKAHEAD_MS, type EventFilterState } from './event-filters';

/** The list's label for production days picked in the header's "Custom range". */
export const CUSTOM_RANGE = 'Custom range';

/**
 * The list under the header's window (owner P01 D2): the production days picked in its "Custom range" (owner 13 Dec
 * 2026, round 3), else the preset from the shared `presetBounds` (month presets = whole plant months of `clock`, owner
 * 14 Dec 2026) ending now, with the rolling look-ahead so stops that start before the next re-resolve stay listed, or,
 * stepped back, ending earlier.
 */
export function withHeaderWindow(state: EventFilterState, header: GlobalWindow, now: number, clock?: PlantMonthClock | null): EventFilterState {
  if (header.custom) {
    return { ...state, from: header.custom.from, to: header.custom.to, windowLabel: CUSTOM_RANGE, relativeWindow: null, headerWindow: 'custom' };
  }
  const label = windowPresetOf(header.key).label;
  const live = header.offset <= 0;
  const bounds = presetBounds(header, now, clock, live ? EVENT_WINDOW_LOOKAHEAD_MS : 0);
  return { ...state, from: bounds.from, to: bounds.to, windowLabel: label, relativeWindow: null, headerWindow: live ? 'live' : 'stepped' };
}

/** The URL parameters of the page's own window; dropping them puts the header's window back. */
const PAGE_WINDOW_PARAMS = ['from', 'to', 'window'] as const;

/** The URL without the page's own window. */
export function withoutPageWindow(params: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams(params);
  for (const name of PAGE_WINDOW_PARAMS) next.delete(name);
  return next;
}
