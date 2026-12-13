import { productionDatesOf } from '@/features/pla-analytics/model/window-range';
import type { AxisSpan } from '@/features/pla-analytics/model/time-axis';
import { zonedParts } from '@/lib/dates';
import type { TrendGroup } from './downtime-filters';

/** Where the window sits on the plant clock: its zone, its production-day start (null: calendar days) and its calendar. */
export interface PlantAxis {
  timeZone: string;
  dayStart: string | null;
  gregorian: boolean;
}

/** "2026-11" of an instant in the plant's zone (Gregorian). */
function monthOf(instant: number, timeZone: string): string {
  const parts = zonedParts(new Date(instant), timeZone);
  return `${parts.year}-${parts.month.padStart(2, '0')}`;
}

/**
 * The steps a day or month trend runs over (owner 13 Dec 2026: a 1-year window shows all of its months, a step without
 * figures as an empty slot, never a zero bar): the plant months, or the production days, of the window's first and last
 * instant. Weeks and shifts keep the server's buckets; so do months of a Persian-calendar plant (its month keys are Persian).
 */
export function trendSpan(window: { from: string; to: string }, grain: TrendGroup, plant: PlantAxis): AxisSpan | undefined {
  const from = Date.parse(window.from);
  const to = Date.parse(window.to);
  if (Number.isNaN(from) || Number.isNaN(to) || to <= from) return undefined;
  if (grain === 'month' && plant.gregorian) return { first: monthOf(from, plant.timeZone), last: monthOf(to - 1, plant.timeZone) };
  if (grain !== 'day') return undefined;
  const days = productionDatesOf(window, plant.timeZone, plant.dayStart);
  return days.start && days.end ? { first: days.start, last: days.end } : undefined;
}
