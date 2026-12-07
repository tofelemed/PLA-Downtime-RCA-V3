import { usePlantClockDay } from '@/features/ux-kit/use-plant-clock-day';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { formatShortDateRange, useCalendarPreference } from '@/lib/dates';
import type { AnalyticsScope } from '../model/analytics-scope';
import { bandSummaryOf, unitsSummaryOf, windowSummaryOf } from '../model/band-summary';
import { plantDaysOf } from '../model/window-range';

/** What the PLA band shows besides units and window. */
export interface BandShown {
  showLedger: boolean;
  showApproved: boolean;
  /** opt-in (Reports, page 40 ruling 4): false when the band shows no window (one shift, one month); true by default */
  showWindow?: boolean;
}

/** The PLA band's summary for its phone button (UI review X2): units, window, and the ledger and revision when shown. */
export function useBandSummary(scope: AnalyticsScope, { showLedger, showApproved, showWindow = true }: BandShown): string {
  const env = useEventHubEnv();
  const pref = useCalendarPreference();
  const dayStart = usePlantClockDay().dayStart;
  const days = plantDaysOf({ from: scope.from, to: scope.to }, env.timezone, dayStart);
  const nameOf = (id: string) => env.units.find((unit) => unit.id === id)?.name ?? env.unitName(id);
  return bandSummaryOf({
    units: unitsSummaryOf(scope.unitIds, nameOf),
    window: showWindow ? windowSummaryOf(scope.windowLabel, formatShortDateRange(days.start, days.end, pref)) : '',
    ledger: showLedger ? scope.ledger : null,
    approvedOnly: showApproved ? scope.approvedOnly : null,
  });
}
