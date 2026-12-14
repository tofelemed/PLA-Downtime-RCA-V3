import { relativeWindowOf } from '@/features/event-hub/model/relative-window';
import { presetBounds, windowKeyOf, windowPresetOf, type GlobalWindow, type PlantMonthClock } from '@/features/ux-kit/global-window';
import { hasAbsoluteWindow, presetWindow, type DowntimeFilters } from './downtime-filters';

/** The label of production days picked in the header's "Custom range" (the downtime pages' chosen-dates words). */
export const CHOSEN_DATES = 'Chosen dates';

/**
 * True when the URL names the page's own window (owner 13 Dec 2026, round 3: it overrides the header's on this page):
 * explicit bounds (a drill link, the previous-window comparison) or a rolling key the header does not offer (`90d`,
 * `8h`, older labels). A header preset in `window=` is the header's own window (the header adopts it).
 */
export function hasPageWindow(params: URLSearchParams): boolean {
  const name = params.get('window');
  return hasAbsoluteWindow(params) || (relativeWindowOf(name) !== null && windowKeyOf(name) === null);
}

type WindowFields = Pick<DowntimeFilters, 'from' | 'to' | 'windowLabel' | 'relativeWindow' | 'headerWindow'>;

/**
 * The header's window on the downtime pages (owner P01 D2; round 3): the production days picked in its custom range;
 * else its preset ending now — kept rolling under the shared key where the pages know one (24 h, 7 and 30 days), so
 * links carry the key — or, for the month presets (whole plant months, owner 14 Dec 2026; `clock`) and stepped-back
 * presets, explicit bounds from the shared `presetBounds`. Never written to the URL.
 */
export function headerWindowOf(header: GlobalWindow, now: number, clock?: PlantMonthClock | null): WindowFields {
  if (header.custom) return { from: header.custom.from, to: header.custom.to, windowLabel: CHOSEN_DATES, relativeWindow: null, headerWindow: true };
  const rolling = header.offset > 0 ? null : relativeWindowOf(header.key);
  if (rolling) return { ...presetWindow(rolling.hours, now), windowLabel: rolling.label, relativeWindow: rolling.key, headerWindow: true };
  const preset = windowPresetOf(header.key);
  const bounds = presetBounds(header, now, clock);
  return { ...bounds, windowLabel: preset.label, relativeWindow: null, headerWindow: true };
}

/** The URL parameters of the page's own window; dropping them puts the header's window back. */
const PAGE_WINDOW_PARAMS = ['from', 'to', 'window'] as const;

/** The URL without the page's own window. */
export function withoutPageWindow(params: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams(params);
  for (const name of PAGE_WINDOW_PARAMS) next.delete(name);
  return next;
}
