import type { DowntimeFilterScope } from './page-settings';

export interface ShownScope {
  scope?: DowntimeFilterScope;
  showTrend?: boolean;
  showSchedule?: boolean;
}

/** Which filters the page's figures take (the scope rules of `page-settings.ts`, unchanged). */
export function shownFilters({ scope = 'period', showTrend = true, showSchedule = true }: ShownScope) {
  return {
    period: scope === 'period',
    revision: scope !== 'operational',
    schedule: showSchedule && (scope === 'period' || scope === 'operational'),
    trend: showTrend,
    micro: scope === 'period',
  };
}

/** Most filters a page without views shows top right (owner P01: one to three filters go in the header actions). */
const TOP_RIGHT_MAX = 3;
/** The period selection: products, shifts and crews. */
const PERIOD_FIELDS = 3;

/**
 * Whether a page without views shows its filters top right (owner 14 Dec 2026, Reliability): the units plus the filters
 * its scope offers number at most three.
 */
export function filtersFitTopRight(scope: ShownScope): boolean {
  const shown = shownFilters(scope);
  const count = 1 + (shown.period ? PERIOD_FIELDS : 0) + [shown.revision, shown.schedule, shown.trend, shown.micro].filter(Boolean).length;
  return count <= TOP_RIGHT_MAX;
}
