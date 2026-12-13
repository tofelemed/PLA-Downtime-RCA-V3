import { useProductionPeriod } from '@/api/v2/queries/production-periods';
import { periodName } from '@/features/ux-kit/labels';
import { formatShortDate, useCalendarPreference } from '@/lib/dates';

/**
 * The period's one name (owner P02 D14: "11 Nov" for a whole day, "8 Nov · Night shift" for a shift) in the plant
 * calendar, once the period record is loaded; null until then. `isDayGrain` is the reconciliation's grain (unknown while
 * it loads: the period reads as a shift when it has a shift name).
 */
export function usePeriodName(periodId: string, isDayGrain: boolean | undefined): string | null {
  const detail = useProductionPeriod(periodId || null).data?.data;
  const pref = useCalendarPreference();
  if (!detail) return null;
  return periodName({ localDate: detail.localDate, shiftName: detail.shiftName, isDayGrain }, (day) => formatShortDate(day, pref, false));
}
