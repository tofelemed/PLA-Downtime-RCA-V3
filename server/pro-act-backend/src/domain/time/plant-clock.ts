import { DateTime } from 'luxon';
import { PlantCalendar } from '../calendar/plant-month';
import { addDays, isoWeekday } from '../calendar/wall-clock';
import { WeekStart, weekKey } from '../calendar/week-start';
import { isValidTimeZone } from '../calendar/zone-timeline';
import { monthOfDate } from '../close/financial-month';
import { DayStartVersion, resolveDayStart } from './day-start-resolution';
import { BoundedInterval } from './interval-algebra';
import { PlantClockError } from './plant-clock-error';
import { CalendarDay, MAX_PLANT_DAYS, plantDays } from './plant-days';
import { wallInstant } from './wall-instant';

/** What a plant's clock is made of (owner #4–#7): every value has one owner, read by `loadPlantClock`. */
export interface PlantClockSettings {
  /** IANA zone of the plant (tenant) */
  timeZone: string;
  weekStart: WeekStart;
  /** ISO weekdays that are not working days (1 = Monday … 7 = Sunday) */
  weekendDays: readonly number[];
  /** month calendar of reports and month close (decision 7, tenant `calendar_system`) */
  calendarSystem: PlantCalendar;
  /** published site calendar versions of the default site; empty = no production day can be named */
  dayStarts: readonly DayStartVersion[];
}

/**
 * The one plant clock (Task 1.3): production day, day window, week, month and weekend of a plant, computed
 * from its zone and the day start of the calendar version in force on each operational date. Day `d` runs
 * `[start(d), start(d + 1))`, where `start(d)` is the wall time `d` + day start in the plant zone, resolved as
 * Postgres resolves it (`wallInstant`: a wall time that occurs twice is the later one, one in a DST gap moves
 * forward), so consecutive days touch, a day is 23, 24 or 25 h long, and SQL `plant_operational_date` agrees.
 * Without a published calendar every production-day question throws `NO_PUBLISHED_CALENDAR`; nothing falls back.
 */
export class PlantClock {
  constructor(readonly settings: PlantClockSettings) {
    if (!isValidTimeZone(settings.timeZone)) {
      throw new PlantClockError(
        'PLANT_TIMEZONE_MISSING',
        `"${settings.timeZone}" is not an IANA time zone`,
      );
    }
  }

  get timeZone(): string {
    return this.settings.timeZone;
  }

  hasCalendar(): boolean {
    return this.settings.dayStarts.length > 0;
  }

  /** The calendar version whose day start applies on `date`. */
  dayStartOn(date: string): DayStartVersion {
    return resolveDayStart(this.settings.dayStarts, date);
  }

  /** The production day `date` as a half-open UTC interval. */
  dayWindow(date: string): BoundedInterval {
    return { start: this.startOf(date), end: this.startOf(addDays(date, 1)) };
  }

  /** The production day an instant belongs to. */
  operationalDateAt(instant: Date): string {
    const local = DateTime.fromJSDate(instant, { zone: this.timeZone });
    const localDate = local.toISODate();
    if (!localDate) throw new RangeError(`invalid instant ${String(instant)}`);
    return this.startOf(localDate) <= instant
      ? localDate
      : addDays(localDate, -1);
  }

  /**
   * The production days that intersect `window`, each clipped to it. A window that needs more than `maxDays`
   * days throws (never a silently shortened list); report callers pass their configured window limit.
   */
  daysIn(window: BoundedInterval, maxDays = MAX_PLANT_DAYS): CalendarDay[] {
    const firstDate = this.operationalDateAt(window.start);
    return plantDays(window, firstDate, (date) => this.startOf(date), maxDays);
  }

  /** The plant's week bucket of an operational date (ISO week for Monday weeks, else the start date). */
  weekKey(date: string): string {
    return weekKey(date, this.settings.weekStart);
  }

  /** The plant's month (`YYYY-MM` in its month calendar) of an operational date. */
  monthKey(date: string): string {
    return monthOfDate(date, this.settings.calendarSystem).key;
  }

  isWeekend(date: string): boolean {
    return this.settings.weekendDays.includes(isoWeekday(date));
  }

  /** UTC instant at which production day `date` starts. */
  private startOf(date: string): Date {
    const { dayStart } = this.dayStartOn(date);
    return wallInstant(date, dayStart, this.timeZone);
  }
}
