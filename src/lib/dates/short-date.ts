import type { CalendarSystem, DateDisplayOptions } from './calendar-types';
import { toDigits } from './digits';
import { NO_DATE, type CalendarDisplayOptions } from './format-date';
import { isoDateToJalali } from './jalali';
import { monthNames } from './plant-month';
import { toInstant, zonedParts } from './zoned-parts';

/**
 * Short dates for text (owner rule, 11 Nov 2026: "7 Nov 11:45", the time zone named once on the screen). The
 * plant calendar and digits apply: Gregorian `12 Oct 2026`, Persian `20 Mehr 1405`. Date fields keep the entry
 * format of `formatDate`; these are for sentences, foot strips and notes. Pages adopt them in their own phase.
 */
interface DayParts {
  year: number;
  month: number;
  day: number;
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

function dayPartsOf(isoDate: string | null | undefined, calendar: CalendarSystem): DayParts | null {
  const match = ISO_DATE.exec(isoDate ?? '');
  if (!match || !isoDate) return null;
  const jalali = isoDateToJalali(isoDate);
  if (!jalali) return null;
  if (calendar === 'persian') return { year: jalali.jy, month: jalali.jm, day: jalali.jd };
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

/** `Oct` (Gregorian, three letters) / `Mehr` (Persian month names have no common short form). */
const monthName = (month: number, calendar: CalendarSystem) => {
  const name = monthNames(calendar)[month - 1] ?? '';
  return calendar === 'persian' ? name : name.slice(0, 3);
};

const dayMonth = (parts: DayParts, calendar: CalendarSystem) => `${parts.day} ${monthName(parts.month, calendar)}`;

/** An operational date `YYYY-MM-DD`: `12 Oct 2026` / `20 Mehr 1405`; `withYear` false for lists inside one year (`18 Oct`). */
export function formatShortDate(isoDate: string | null | undefined, opts: CalendarDisplayOptions = {}, withYear = true): string {
  const calendar = opts.calendar ?? 'gregorian';
  const parts = dayPartsOf(isoDate, calendar);
  if (!parts) return NO_DATE;
  return toDigits(withYear ? `${dayMonth(parts, calendar)} ${parts.year}` : dayMonth(parts, calendar), opts.digits);
}

/** Inclusive operational dates: `12 Oct – 11 Nov 2026`; across a new year both years; one day once. */
export function formatShortDateRange(start: string | null | undefined, end: string | null | undefined, opts: CalendarDisplayOptions = {}): string {
  const calendar = opts.calendar ?? 'gregorian';
  const from = dayPartsOf(start, calendar);
  const to = dayPartsOf(end, calendar);
  if (!from || !to) return NO_DATE;
  if (start === end) return formatShortDate(start, opts);
  return toDigits(rangeText(from, to, calendar), opts.digits);
}

/** `1 – 7 Oct 2026` in one month, `12 Oct – 11 Nov 2026` in one year, both years across a new year. */
function rangeText(from: DayParts, to: DayParts, calendar: CalendarSystem): string {
  if (from.year !== to.year) return `${dayMonth(from, calendar)} ${from.year} – ${dayMonth(to, calendar)} ${to.year}`;
  if (from.month === to.month) return `${from.day} – ${dayMonth(to, calendar)} ${to.year}`;
  return `${dayMonth(from, calendar)} – ${dayMonth(to, calendar)} ${to.year}`;
}

/** An instant on the plant clock: `11 Nov 13:25` (no zone: the header names it once); `withYear` for lists whose window crosses a new year. */
export function formatShortDateTime(value: string | null | undefined, opts: DateDisplayOptions, withYear = false): string {
  const instant = toInstant(value);
  if (!instant) return NO_DATE;
  const calendar = opts.calendar ?? 'gregorian';
  const parts = zonedParts(instant, opts.timeZone, calendar);
  const year = withYear ? ` ${parts.year}` : '';
  return toDigits(`${Number(parts.day)} ${monthName(Number(parts.month), calendar)}${year} ${parts.hour}:${parts.minute}`, opts.digits);
}
