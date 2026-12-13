import { HOUR_MS, rollingWindow } from '@/api/v2/queries/time-window';
import { windowEnd, windowPresetOf, type GlobalWindow } from '@/features/ux-kit/global-window';
import { presetWindow, type EventFilterState } from './event-filters';

/** The list's label for production days picked in the header's "Custom range". */
export const CUSTOM_RANGE = 'Custom range';

/**
 * The list under the header's window (owner P01 D2): the production days picked in its "Custom range" (owner 13 Dec
 * 2026, round 3), else the preset ending now, with the rolling look-ahead so stops that start before the next
 * re-resolve stay listed, or, stepped back, ending whole window lengths earlier.
 */
export function withHeaderWindow(state: EventFilterState, header: GlobalWindow, now: number): EventFilterState {
  if (header.custom) {
    return { ...state, from: header.custom.from, to: header.custom.to, windowLabel: CUSTOM_RANGE, relativeWindow: null, headerWindow: 'custom' };
  }
  const preset = windowPresetOf(header.key);
  if (header.offset <= 0) {
    const live = presetWindow(preset.hours, preset.label, now);
    return { ...state, from: live.from, to: live.to, windowLabel: preset.label, relativeWindow: null, headerWindow: 'live' };
  }
  const stepped = rollingWindow(preset.hours * HOUR_MS, windowEnd(header.key, header.offset, now));
  return { ...state, from: stepped.from, to: stepped.to, windowLabel: preset.label, relativeWindow: null, headerWindow: 'stepped' };
}

/** The URL parameters of the page's own window; dropping them puts the header's window back. */
const PAGE_WINDOW_PARAMS = ['from', 'to', 'window'] as const;

/** The URL without the page's own window. */
export function withoutPageWindow(params: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams(params);
  for (const name of PAGE_WINDOW_PARAMS) next.delete(name);
  return next;
}
