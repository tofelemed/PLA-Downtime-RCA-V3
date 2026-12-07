import type { MonthCloseView } from '@/api/v2/types/month-close';
import type { LocalDateRange } from '@/features/ux-kit/date-inputs';
import { addCalendarDays } from '@/lib/dates';

/** A financial month's production days `[firstDate, endDate)` as inclusive dates; the server cuts their window (Task 1.8b). */
export function monthDays(view: Pick<MonthCloseView, 'firstDate' | 'endDate'>): LocalDateRange {
  return { start: view.firstDate, end: addCalendarDays(view.endDate, -1) };
}
