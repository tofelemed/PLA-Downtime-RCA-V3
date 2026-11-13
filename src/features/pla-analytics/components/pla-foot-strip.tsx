import { useLocation } from 'react-router-dom';
import { analysisHref } from '@/features/analysis-navigation/analysis-pages';
import { PageFootStrip } from '@/features/ux-kit/band';
import { formatShortDateRange, useCalendarPreference } from '@/lib/dates';
import { useProductionDayStart } from '../hooks/use-production-day-start';
import type { AnalyticsScope } from '../model/analytics-scope';
import { nextViewMode, viewHref, type ViewChoice } from '../model/view-modes';
import { plantDaysOf } from '../model/window-range';

export interface PlaFootStripProps {
  scope: AnalyticsScope;
  timeZone: string;
  /** the tab row's pages in their order (the same list the user sees) */
  pages: readonly { path: string; label: string }[];
  /** the page's row of views (`?breakdown=` …): the strip steps through them before the next page; `reset` as the row */
  views?: ViewChoice;
  /** false on a page that shows the declared note instead of figures: no band, so no window to state (batch B1 check) */
  withWindow?: boolean;
}

/**
 * The PLA foot strip (owner page pattern, 11 Nov 2026): the window once, in plant production days ("12 Oct –
 * 11 Nov 2026"), and "Next: X →" with the same scope: the following view of the page's row of views, then the
 * following tab; none after the last tab. A declared capacity page keeps only "Next" (`withWindow` false).
 */
export function PlaFootStrip({ scope, timeZone, pages, views, withWindow = true }: PlaFootStripProps) {
  const location = useLocation();
  const pref = useCalendarPreference();
  const { dayStart } = useProductionDayStart();
  const days = plantDaysOf({ from: scope.from, to: scope.to }, timeZone, dayStart);
  const index = pages.findIndex((page) => page.path === location.pathname);
  const following = index >= 0 ? pages[index + 1] : undefined;
  const nextView = views ? nextViewMode(views.options, new URLSearchParams(location.search).get(views.param)) : null;
  const next = nextView && views
    ? { to: viewHref(location, views, nextView.value), label: nextView.label }
    : following ? { to: analysisHref(following.path, location), label: following.label } : undefined;
  return (
    <PageFootStrip
      testId="pla-foot-strip"
      summary={withWindow ? formatShortDateRange(days.start, days.end, pref) : undefined}
      next={next}
    />
  );
}
