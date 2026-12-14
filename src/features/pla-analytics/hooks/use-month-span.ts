import { usePlantClock } from '@/api/v2/queries/plant-clock';
import { trendSpan } from '@/features/downtime-analysis/model/trend-span';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { useCalendarPreference } from '@/lib/dates';
import type { AnalyticsScope } from '../model/analytics-scope';
import type { AxisSpan } from '../model/time-axis';

/**
 * The months a monthly trend runs over (owner P01: a 1-year window reads as all of its months, a month without figures an
 * empty slot; 14 Dec 2026: the window is whole plant months, so 1 year = 12 slots): the months of the window's production
 * days on a Gregorian plant; undefined for other grains and Persian months (the server's buckets).
 */
export function useMonthSpan(scope: Pick<AnalyticsScope, 'from' | 'to' | 'trendBy'>): AxisSpan | undefined {
  const timeZone = useEventHubEnv().timezone;
  const dayStart = usePlantClock().clock?.dayStart ?? null;
  const gregorian = useCalendarPreference().calendar !== 'persian';
  return scope.trendBy === 'month' ? trendSpan(scope, 'month', { timeZone, dayStart, gregorian }) : undefined;
}
