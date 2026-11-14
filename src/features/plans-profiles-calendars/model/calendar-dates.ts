import type { CalendarPreference } from '@/lib/dates';
import { formatShortDate } from '@/lib/dates/short-date';

/** The year part of a short date ("2026" of "17 Oct 2026"). */
const yearOf = (text: string) => text.split(' ').pop() ?? '';

/**
 * A production day in the short plant form for lists (page 52 rulings 5, 25): "17 Oct" inside the plant's current year,
 * "17 Oct 2025" outside it. `today` is the plant's production day today.
 */
export function listDay(iso: string, pref: CalendarPreference, today: string): string {
  const full = formatShortDate(iso, pref);
  return yearOf(full) === yearOf(formatShortDate(today, pref)) ? formatShortDate(iso, pref, false) : full;
}

/** "17 Oct – open-ended" (list form); the end day is excluded, as the help says. */
export function effectiveListText(range: { from: string; to: string | null }, pref: CalendarPreference, today: string): string {
  return `${listDay(range.from, pref, today)} – ${range.to ? listDay(range.to, pref, today) : 'open-ended'}`;
}

/** "17 Oct 2026 – open-ended": the full dates of a frozen version (the cell's title, the version card). */
export function effectiveFullText(range: { from: string; to: string | null }, pref: CalendarPreference): string {
  return `${formatShortDate(range.from, pref)} – ${range.to ? formatShortDate(range.to, pref) : 'open-ended'}`;
}

/** "3 shifts", "1 shift". */
export const shiftCountText = (count: number) => `${count} ${count === 1 ? 'shift' : 'shifts'}`;
