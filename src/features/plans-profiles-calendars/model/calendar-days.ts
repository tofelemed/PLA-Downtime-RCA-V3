import type { WeekStart } from '@/api/v2/types/administration';
import { weekStartIndex } from '@/features/ux-kit/date-inputs/calendar-month-model';

/**
 * Shift days in the plant week order (page 52 rulings 17 and 19). The stored value stays the server's ISO weekdays
 * (`daysOfWeek`, Monday = 1 … Sunday = 7; none stored = every day); only the names and their order follow the plant
 * `weekStart` (Saturday on Iranian plants).
 */
export interface DayToggle {
  iso: number;
  short: string;
}

/** Sunday-first short names, the index of `Date.getDay()`. */
const SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

/** The draft text of a shift whose "Every day" is off with no day chosen; never saved (validation refuses it). */
export const NO_DAYS = '-';
export const EVERY_DAY = 'Every day';
export const DAYS_REQUIRED = 'Choose at least one day, or Every day.';

const isoOfIndex = (index: number) => (index === 0 ? 7 : index);

/** The seven day toggles in the plant week order (Sat … Fri when the week starts on Saturday). */
export function dayToggles(weekStart: WeekStart): DayToggle[] {
  const start = weekStartIndex(weekStart);
  return SHORT.map((_, offset) => {
    const index = (start + offset) % 7;
    return { iso: isoOfIndex(index), short: SHORT[index] };
  });
}

/** The ISO weekdays held by a draft's text ("6,7" → [6, 7]; "" or "-" → none). */
export function daysListOf(text: string): number[] {
  return text
    .split(',')
    .map((part) => Number(part.trim()))
    .filter((day) => Number.isInteger(day) && day >= 1 && day <= 7);
}

/** The draft text of the chosen days, in ISO order; no day chosen is `NO_DAYS`. */
export function daysTextOf(isoList: readonly number[]): string {
  if (isoList.length === 0) return NO_DAYS;
  return [...new Set(isoList)].sort((a, b) => a - b).join(',');
}

/** "Sat, Sun, Mon" in the plant week order, or "Every day" when no day is stored. */
export function daysWords(days: readonly number[] | undefined, weekStart: WeekStart): string {
  if (!days || days.length === 0) return EVERY_DAY;
  const chosen = new Set(days);
  return dayToggles(weekStart)
    .filter((toggle) => chosen.has(toggle.iso))
    .map((toggle) => toggle.short)
    .join(', ');
}
