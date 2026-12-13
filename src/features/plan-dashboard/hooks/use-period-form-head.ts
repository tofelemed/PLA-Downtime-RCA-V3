import { useReconciliation } from '@/api/v2/queries/period-overview';
import type { RevisionSelector } from '@/api/v2/types/period-overview';
import type { PeriodDetailView } from '@/api/v2/types/periods';
import { periodName } from '@/features/ux-kit/labels';
import { formatShortDate, useCalendarPreference } from '@/lib/dates';

/** The parent's name while the period loads or after it failed. */
const PERIOD_FALLBACK = 'Period';

/**
 * The head of a form opened from a period (owner P02): the period's one shared name for the parent link ("8 Nov · Night
 * shift", "11 Nov" for a whole day) and whether its own run is declared (the form's "!"). The reconciliation read gives
 * the grain and the basis; while it loads or after it fails the form is not declared and never blocked.
 */
export function usePeriodFormHead(detail: PeriodDetailView | undefined, periodId: string, view: RevisionSelector) {
  const reconciliation = useReconciliation(periodId || null, view);
  const preference = useCalendarPreference();
  const facts = reconciliation.data;
  const parentLabel = detail
    ? periodName({ localDate: detail.localDate, shiftName: detail.shiftName, isDayGrain: facts?.isDayGrain }, (day) => formatShortDate(day, preference))
    : PERIOD_FALLBACK;
  return { parentLabel, declared: facts?.lossBasis === 'declared' };
}
