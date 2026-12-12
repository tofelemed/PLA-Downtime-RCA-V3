import type { TrendGroup } from '@/api/v2/types/pla-analytics';
import { addCalendarDays, formatShortDate, monthNames, type CalendarDisplayOptions } from '@/lib/dates';
import { bucketLabel } from './buckets';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_WEEK = /^(\d{4})-W(\d{2})$/;
const MONTH = /^(\d{4})-(\d{2})$/;
/** A longer run of missing buckets (more than about a year of days) is left as it is. */
const MAX_GAP = 400;

interface Grain {
  pattern: RegExp;
  next: (key: string) => string;
}

const pad = (value: number, size: number) => String(value).padStart(size, '0');

/** The ISO week (`2026-W41`) a calendar day falls in: the week of its Thursday. */
function isoWeekOf(isoDate: string): string {
  const weekday = new Date(`${isoDate}T00:00:00Z`).getUTCDay() || 7;
  const thursday = addCalendarDays(isoDate, 4 - weekday);
  const year = Number(thursday.slice(0, 4));
  const dayOfYear = (Date.parse(`${thursday}T00:00:00Z`) - Date.UTC(year, 0, 1)) / 86_400_000;
  return `${year}-W${pad(Math.floor(dayOfYear / 7) + 1, 2)}`;
}

/** The ISO week after `2026-W41`, from its Monday (the week holding 4 January is week 1). */
function nextIsoWeek(key: string): string {
  const [, year, week] = ISO_WEEK.exec(key) ?? [];
  const jan4 = `${year}-01-04`;
  const jan4Weekday = new Date(`${jan4}T00:00:00Z`).getUTCDay() || 7;
  const monday = addCalendarDays(jan4, (Number(week) - 1) * 7 - (jan4Weekday - 1));
  return isoWeekOf(addCalendarDays(monday, 7));
}

/** The month after `YYYY-MM`, in whichever calendar the key is (a Persian plant keys months `1405-07`). */
function nextMonth(key: string): string {
  const [, year, month] = MONTH.exec(key) ?? [];
  const index = Number(year) * 12 + Number(month);
  return `${pad(Math.floor(index / 12), 4)}-${pad((index % 12) + 1, 2)}`;
}

/** The calendar step of a grain for a key of that grain; shifts have no known step (the shift pattern is not here). */
function grainOf(key: string, groupBy: TrendGroup | string): Grain | null {
  if (groupBy === 'day' && DATE.test(key)) return { pattern: DATE, next: (k) => addCalendarDays(k, 1) };
  // a plant whose week does not start on Monday keys each week by its first day (DT-10)
  if (groupBy === 'week' && DATE.test(key)) return { pattern: DATE, next: (k) => addCalendarDays(k, 7) };
  if (groupBy === 'week' && ISO_WEEK.test(key)) return { pattern: ISO_WEEK, next: nextIsoWeek };
  if (groupBy === 'month' && MONTH.test(key)) return { pattern: MONTH, next: nextMonth };
  return null;
}

/**
 * The buckets strictly between two consecutive server buckets on the grain's calendar step (Traverse §13.11: a time
 * axis is a time scale). None when either key is not of the grain, `to` is not later, or `to` is off the step.
 */
export function missingBuckets(from: string | null, to: string | null, groupBy: TrendGroup | string): string[] {
  const grain = from === null ? null : grainOf(from, groupBy);
  if (!grain || from === null || to === null || !grain.pattern.test(to)) return [];
  const keys: string[] = [];
  let key = grain.next(from);
  while (key < to && keys.length <= MAX_GAP) {
    keys.push(key);
    key = grain.next(key);
  }
  return key === to && keys.length <= MAX_GAP ? keys : [];
}

/** One slot of a time axis. */
export interface AxisSlot {
  key: string | null;
  /** the plant short date of the bucket ("17 Oct 2026"), for the tooltip and the values table */
  label: string;
  /** the axis tick: the label without its year when every dated bucket falls in one plant year ("17 Oct") */
  tick: string;
  /** a bucket the server sent no row for: drawn as nothing (no bar, a break in the line), never as zero */
  gap: boolean;
}

/** True when every dated key (day, shift, plant week) shows the same year in the plant calendar. */
function inOneYear(keys: ReadonlyArray<string | null>, pref: CalendarDisplayOptions): boolean {
  const dated = keys.filter((key): key is string => key !== null && DATE.test(key.slice(0, 10)));
  return new Set(dated.map((key) => formatShortDate(key.slice(0, 10), pref).split(' ').at(-1))).size <= 1;
}

/** The server keys in their order with every bucket missing between two consecutive ones (`gap`), for a time scale. */
export function withGaps(keys: ReadonlyArray<string | null>, groupBy: TrendGroup | string): Array<{ key: string | null; gap: boolean }> {
  return keys.flatMap((key, index) => [
    ...(index > 0 ? missingBuckets(keys[index - 1], key, groupBy) : []).map((missing) => ({ key: missing, gap: true })),
    { key, gap: false },
  ]);
}

/** The months shown span more than one year: their ticks name the year. */
function monthsSpanYears(keys: ReadonlyArray<string | null>): boolean {
  return new Set(keys.filter((key): key is string => key !== null && MONTH.test(key)).map((key) => key.slice(0, 4))).size > 1;
}

/** A Gregorian month tick: "Oct", or "Oct 2026" when the axis spans years (P01: a 1-year window reads as months). */
function monthTick(key: string | null, pref: CalendarDisplayOptions, withYear: boolean): string | null {
  const month = key === null || pref.calendar === 'persian' ? null : MONTH.exec(key);
  if (!month) return null;
  const name = monthNames('gregorian')[Number(month[2]) - 1].slice(0, 3);
  return withYear ? `${name} ${month[1]}` : name;
}

/** The first and last step of the window (same grain as the keys): the axis is padded out to them with empty slots. */
export interface AxisSpan {
  first: string;
  last: string;
}

/** The server keys with the window's first and last step added when the data starts later or ends earlier. */
function spanned(keys: ReadonlyArray<string | null>, span: AxisSpan | undefined): { keys: Array<string | null>; added: Set<string> } {
  const dated = keys.filter((key): key is string => key !== null);
  if (!span || dated.length === 0) return { keys: [...keys], added: new Set() };
  const head = span.first < dated[0] ? [span.first] : [];
  const tail = span.last > (dated.at(-1) ?? '') ? [span.last] : [];
  return { keys: [...head, ...keys, ...tail], added: new Set([...head, ...tail]) };
}

/**
 * The slots of a time axis (UI review 39.5, D16): each server bucket in the server's order, with a gap slot for every
 * bucket missing between two consecutive ones, so the axis is a time scale and a line breaks over the missing days.
 * With a `span`, the axis also runs from the window's first step to its last (empty slots, never zero). Labels and
 * ticks use the plant's short date (calendar and digits from the plant settings); Gregorian months tick as "Oct".
 */
export function axisSlots(keys: ReadonlyArray<string | null>, groupBy: TrendGroup | string, pref: CalendarDisplayOptions, span?: AxisSpan): AxisSlot[] {
  const padded = spanned(keys, span);
  const withYear = !inOneYear(padded.keys, pref);
  const monthYears = monthsSpanYears(padded.keys);
  return withGaps(padded.keys, groupBy).map(({ key, gap }) => ({
    key,
    gap: gap || (key !== null && padded.added.has(key)),
    label: bucketLabel(key, groupBy, pref, { style: 'short' }),
    tick: (groupBy === 'month' ? monthTick(key, pref, monthYears) : null) ?? bucketLabel(key, groupBy, pref, { style: 'short', withYear }),
  }));
}
