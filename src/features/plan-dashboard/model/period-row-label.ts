import type { PeriodSummaryView } from '@/api/v2/types/period-overview';
import { formatShortDate, type CalendarDisplayOptions } from '@/lib/dates';

/**
 * "17 Oct · A" for a shift period, "26 Oct · Day" for a period spanning its operational day, in the plant calendar
 * (page 9 ruling 15); `withYear` when the plan window crosses a year ("20 Dec 2025 · A").
 */
export function periodRowLabel(row: Pick<PeriodSummaryView, 'localDate' | 'shiftName'>, isDay: boolean, display: CalendarDisplayOptions = {}, withYear = false): string {
  const date = formatShortDate(row.localDate, display, withYear);
  if (isDay) return `${date} · Day`;
  return row.shiftName ? `${date} · ${row.shiftName}` : date;
}
