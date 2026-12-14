import { productionDatesOf } from '@/features/pla-analytics/model/window-range';
import type { AxisSpan } from '@/features/pla-analytics/model/time-axis';
import type { TrendGroup } from './downtime-filters';

/** Where the window sits on the plant clock: its zone, its production-day start (null: calendar days) and its calendar. */
export interface PlantAxis {
  timeZone: string;
  dayStart: string | null;
  gregorian: boolean;
}

/**
 * The steps a day or month trend runs over (owner 13 Dec 2026: a 1-year window shows all of its months, a step without
 * figures as an empty slot, never a zero bar): the production days of the window's first and last instant, or their
 * months (a whole-month window, owner 14 Dec 2026, gives exactly its months: 1 year = 12 slots). Weeks and shifts keep
 * the server's buckets; so do months of a Persian-calendar plant (its month keys are Persian).
 */
export function trendSpan(window: { from: string; to: string }, grain: TrendGroup, plant: PlantAxis): AxisSpan | undefined {
  const from = Date.parse(window.from);
  const to = Date.parse(window.to);
  if (Number.isNaN(from) || Number.isNaN(to) || to <= from) return undefined;
  const monthly = grain === 'month' && plant.gregorian;
  if (!monthly && grain !== 'day') return undefined;
  const days = productionDatesOf(window, plant.timeZone, plant.dayStart);
  if (!days.start || !days.end) return undefined;
  return monthly ? { first: days.start.slice(0, 7), last: days.end.slice(0, 7) } : { first: days.start, last: days.end };
}
