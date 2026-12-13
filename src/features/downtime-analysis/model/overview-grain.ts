import { stepOfSpan } from '@/features/pla-analytics/model/dashboard-scope';
import type { DowntimeFilters } from './downtime-filters';

/**
 * The Overview's trend step follows the window (owner 13 Dec 2026: a 1-year window by month), as the dashboard steps its
 * charts: shifts for a day, days up to a month, weeks for a quarter, months beyond. The Overview offers no "Trend by";
 * the server groups the bars, the page adds nothing.
 */
export function overviewFilters(filters: DowntimeFilters): DowntimeFilters {
  const trendBy = stepOfSpan(filters.from, filters.to);
  return trendBy === filters.trendBy ? filters : { ...filters, trendBy };
}
