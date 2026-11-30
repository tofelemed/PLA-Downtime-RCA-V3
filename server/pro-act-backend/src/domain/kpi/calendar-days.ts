import { DateTime } from 'luxon';
import { BoundedInterval } from '../time/interval-algebra';
import { CalendarDay, plantDays } from '../time/plant-days';

export type { CalendarDay } from '../time/plant-days';

function timeParts(dayStart: string): {
  hour: number;
  minute: number;
  second: number;
} {
  const [hour = 0, minute = 0, second = 0] = dayStart
    .split(':')
    .map((part) => Number(part));
  return { hour, minute, second };
}

/** UTC instant at which the operational day `localDate` starts in `zone` (DST-correct, luxon). */
function dayStartAt(localDate: string, zone: string, dayStart: string): Date {
  return DateTime.fromISO(localDate, { zone })
    .set(timeParts(dayStart))
    .toUTC()
    .toJSDate();
}

/** Operational date of an instant: the local date of `instant − dayStart` in `zone`. */
export function operationalDateOf(
  instant: Date,
  zone: string,
  dayStart: string,
): string {
  const local = DateTime.fromJSDate(instant, { zone }).minus(
    timeParts(dayStart),
  );
  return local.toISODate() ?? '';
}

/**
 * Legacy single-day-start form of `plantDays` (Task 1.3, A18a): the plant's production days in `zone` from one
 * fixed `dayStart` that intersect `window`, clipped to it. Task 1.5 deletes it in favour of `PlantClock.daysIn`.
 */
export function calendarDays(
  window: BoundedInterval,
  zone: string,
  dayStart: string,
): CalendarDay[] {
  const firstDate = operationalDateOf(window.start, zone, dayStart);
  const startOf = (localDate: string) => dayStartAt(localDate, zone, dayStart);
  return plantDays(window, firstDate, startOf);
}
