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

/** Upper bound of days one window may produce (the reports allow 400 days). */
const MAX_DAYS = 402;

/**
 * The production days from `firstDate` on that intersect `window`, each clipped to it (half-open). Day `d`
 * runs from `startOf(d)` to `startOf(d + 1)`, so the days are contiguous and sorted and a day is as long as
 * the zone and day starts make it (23 or 25 h on a DST change or a day-start change). An empty window gives
 * none; at most 402 days are produced.
 */
export function plantDays(
  window: BoundedInterval,
  firstDate: string,
  startOf: DayStartOf,
): CalendarDay[] {
  const days: CalendarDay[] = [];
  let localDate = firstDate;
  let start = startOf(localDate);
  for (let step = 0; step < MAX_DAYS && start < window.end; step += 1) {
    const following = addDays(localDate, 1);
    const end = startOf(following);
    const clipped = clip({ start, end }, window);
    if (clipped) days.push({ localDate, ...clipped });
    localDate = following;
    start = end;
  }
  return days;
}
