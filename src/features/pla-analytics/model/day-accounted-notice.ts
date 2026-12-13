import type { DayAccountedV2View } from '@/api/v2/types/reports';
import { formatShortDate, type CalendarDisplayOptions } from '@/lib/dates';
import type { CardNotice } from './card-notice';

/** At most this many dates in the hover line; the rest are counted. */
const MAX_DATES = 8;

/**
 * The "!" line of a shift view (P4 4.10a, F4; owner 13 Dec 2026, round 3: no text above the trend), shared by the OEE and
 * the unaccounted trends: the days of the window accounted as one daily total, which have no shift or crew figures, as
 * one compact line. Each date once (several units can share a day), the year only when the dates fall in different
 * plant years, at most eight dates; null when there is none.
 */
export function dayAccountedNotice(days: readonly DayAccountedV2View[], pref: CalendarDisplayOptions): CardNotice | null {
  const dates = [...new Set(days.map((day) => day.localDate))].sort();
  if (dates.length === 0) return null;
  const years = new Set(dates.map((date) => formatShortDate(date, pref).split(' ').at(-1)));
  const shown = dates.slice(0, MAX_DATES).map((date) => formatShortDate(date, pref, years.size > 1));
  const more = dates.length > MAX_DATES ? ` and ${dates.length - MAX_DATES} more` : '';
  return { text: `Recorded as one daily total, so no shift or crew figures: ${shown.join(', ')}${more}`, testId: 'day-accounted-note' };
}
