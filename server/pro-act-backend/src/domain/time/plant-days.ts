import { addDays } from '../calendar/wall-clock';
import { BoundedInterval, clip } from './interval-algebra';

/** One production day of the plant clipped to a window: its operational date and UTC bounds. */
export interface CalendarDay {
  /** operational date (YYYY-MM-DD): the local date on which the day starts */
  localDate: string;
  start: Date;
  end: Date;
}

/** The UTC instant at which an operational date's production day starts. */
export type DayStartOf = (localDate: string) => Date;

/** Default upper bound of days one window may produce (a 400-day report window touches at most 402). */
export const MAX_PLANT_DAYS = 402;

/**
 * The production days from `firstDate` on that intersect `window`, each clipped to it (half-open). Day `d`
 * runs from `startOf(d)` to `startOf(d + 1)`, so the days are contiguous and sorted and a day is as long as
 * the zone and day starts make it (23 or 25 h on a DST change or a day-start change). An empty window gives
 * none. A window that needs more than `maxDays` days throws a RangeError instead of returning a shortened
 * list (the step count also stops an Invalid Date from looping).
 */
export function plantDays(
  window: BoundedInterval,
  firstDate: string,
  startOf: DayStartOf,
  maxDays = MAX_PLANT_DAYS,
): CalendarDay[] {
  const days: CalendarDay[] = [];
  let localDate = firstDate;
  let start = startOf(localDate);
  for (let step = 0; start < window.end; step += 1) {
    if (step >= maxDays) {
      throw new RangeError(
        `the window spans more than ${maxDays} production days`,
      );
    }
    const following = addDays(localDate, 1);
    const end = startOf(following);
    const clipped = clip({ start, end }, window);
    if (clipped) days.push({ localDate, ...clipped });
    localDate = following;
    start = end;
  }
  return days;
}
