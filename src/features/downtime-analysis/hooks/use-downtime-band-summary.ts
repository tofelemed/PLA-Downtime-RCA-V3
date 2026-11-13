import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { useProductionDayStart } from '@/features/pla-analytics/hooks/use-production-day-start';
import { bandSummaryOf, unitsSummaryOf, windowSummaryOf } from '@/features/pla-analytics/model/band-summary';
import { plantDaysOf } from '@/features/pla-analytics/model/window-range';
import { formatShortDateRange, useCalendarPreference } from '@/lib/dates';
import { classLabel, filtersSummary } from '../model/band-summary';
import type { DowntimeFilters } from '../model/downtime-filters';

/** The band controls a page offers that the phone button names. */
export interface SummaryShown {
  revision: boolean;
  schedule: boolean;
  micro: boolean;
}

/**
 * What the downtime band is set to, for its phone button (page 13 F1, the PLA band's words, UI review X2): the units,
 * the window (its preset, or the plant-day range of chosen dates) and the revision — "All units · Last 30 days · Include
 * drafts" — then each filter that narrows the figures (`narrowed`: chosen products, shifts or crews; a schedule class;
 * "Include micro-stops"). Choices left at "all" and the page's mode and trend step are not repeated, as on the PLA band.
 */
export function useDowntimeBandSummary(filters: DowntimeFilters, shown: SummaryShown, narrowed: readonly string[]): string {
  const env = useEventHubEnv();
  const pref = useCalendarPreference();
  const { dayStart } = useProductionDayStart();
  const days = plantDaysOf({ from: filters.from, to: filters.to }, env.timezone, dayStart);
  const nameOf = (id: string) => env.units.find((unit) => unit.id === id)?.name ?? env.unitName(id);
  const scope = bandSummaryOf({
    units: unitsSummaryOf(filters.unitIds, nameOf),
    window: windowSummaryOf(filters.windowLabel, formatShortDateRange(days.start, days.end, pref)),
    approvedOnly: shown.revision ? filters.approvedOnly : null,
  });
  const schedule = shown.schedule && filters.scheduleClass !== 'all' ? classLabel(filters.scheduleClass) : null;
  const micro = shown.micro && filters.includeMicroStops ? 'Include micro-stops' : null;
  return filtersSummary([scope, ...narrowed, schedule, micro]);
}
