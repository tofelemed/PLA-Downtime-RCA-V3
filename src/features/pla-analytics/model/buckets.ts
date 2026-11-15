import type { TrendGroup } from '@/api/v2/types/pla-analytics';
import { monthLabelOf } from '@/features/month-close/model/month-label';
import { formatOperationalDate, formatShortDate, formatShortDateRange, toDigits, type CalendarDisplayOptions } from '@/lib/dates';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const WEEK = /^(\d{4})-W(\d{2})$/;
const MONTH = /^(\d{4})-(\d{2})$/;

/** Last day of a `YYYY-MM` month as `YYYY-MM-DD` (calendar arithmetic for the label only). */
function monthEnd(year: number, month: number): string {
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${year}-${String(month).padStart(2, '0')}-${String(last).padStart(2, '0')}`;
}

export interface BucketLabelOptions {
  /**
   * `short`: the plant short date of text ("17 Oct 2026", "1 – 31 Oct 2026"; page 4 ruling 14), which every chart
   * axis uses (UI review 39.5). Without it the date-field format stays.
   */
  style?: 'short';
  /** `false` drops the year from a short day ("17 Oct"): an axis tick whose dates all fall in one year (default true) */
  withYear?: boolean;
}

type DayFormat = (isoDate: string) => string;

const dayFormatOf = (pref: CalendarDisplayOptions, options: BucketLabelOptions): DayFormat =>
  options.style === 'short' ? (date) => formatShortDate(date, pref, options.withYear ?? true) : (date) => formatOperationalDate(date, pref);

/** "<day> <shift>" (a day-grain period has no shift and reads as its day). */
function shiftLabel(key: string, day: DayFormat): string {
  const [date, ...shift] = key.split(' ');
  return DATE.test(date) ? `${day(date)} ${shift.join(' ')}`.trim() : key;
}

/** A Persian-calendar plant's month as "Mehr 1405"; a Gregorian month as its date range. */
function monthLabel(key: string, month: RegExpExecArray, pref: CalendarDisplayOptions, options: BucketLabelOptions): string {
  if (pref.calendar === 'persian') return monthLabelOf(key, 'persian', pref.digits ?? 'latin');
  const start = `${key}-01`;
  const end = monthEnd(Number(month[1]), Number(month[2]));
  if (options.style === 'short') return formatShortDateRange(start, end, pref);
  return `${formatOperationalDate(start, pref)} – ${formatOperationalDate(end, pref)}`;
}

/**
 * Display label of a server bucket key (site-local operational dates, AN03): a day in the plant calendar,
 * "<day> <shift>", "Week 40 of 2026" (ISO) or "Week from <first day>" (weeks not starting on Monday), or a month: on a Persian-calendar plant the server keys months in
 * that calendar (`1405-07`), shown as "Mehr 1405"; Gregorian months show as their date range. Unknown keys are returned as they are.
 */
export function bucketLabel(key: string | null, groupBy: TrendGroup | string, pref: CalendarDisplayOptions, options: BucketLabelOptions = {}): string {
  if (!key) return '—';
  const day = dayFormatOf(pref, options);
  if (groupBy === 'shift') return shiftLabel(key, day);
  const week = WEEK.exec(key);
  if (week) return toDigits(`Week ${Number(week[2])} of ${week[1]}`, pref.digits);
  // a plant whose week does not start on Monday (DT-10) keys each week by its first day
  if (groupBy === 'week' && DATE.test(key)) return `Week from ${day(key)}`;
  const month = MONTH.exec(key);
  if (month) return monthLabel(key, month, pref, options);
  return DATE.test(key) ? day(key) : key;
}
