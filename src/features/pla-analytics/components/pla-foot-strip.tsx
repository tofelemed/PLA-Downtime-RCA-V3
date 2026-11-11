import { useLocation } from 'react-router-dom';
import { analysisHref } from '@/features/analysis-navigation/analysis-pages';
import { PageFootStrip } from '@/features/ux-kit/band';
import { formatShortDateRange, useCalendarPreference } from '@/lib/dates';
import { useProductionDayStart } from '../hooks/use-production-day-start';
import type { AnalyticsScope } from '../model/analytics-scope';
import { plantDaysOf } from '../model/window-range';

export interface PlaFootStripProps {
  scope: AnalyticsScope;
  timeZone: string;
  /** the tab row's pages in their order (the same list the user sees) */
  pages: readonly { path: string; label: string }[];
}

/**
 * The PLA foot strip (owner page pattern, 11 Nov 2026): the window once, in plant production days ("12 Oct –
 * 11 Nov 2026"), and "Next: X →" to the following tab with the same scope; none after the last tab.
 */
export function PlaFootStrip({ scope, timeZone, pages }: PlaFootStripProps) {
  const location = useLocation();
  const pref = useCalendarPreference();
  const { dayStart } = useProductionDayStart();
  const days = plantDaysOf({ from: scope.from, to: scope.to }, timeZone, dayStart);
  const index = pages.findIndex((page) => page.path === location.pathname);
  const following = index >= 0 ? pages[index + 1] : undefined;
  return (
    <PageFootStrip
      testId="pla-foot-strip"
      summary={formatShortDateRange(days.start, days.end, pref)}
      next={following ? { to: analysisHref(following.path, location), label: following.label } : undefined}
    />
  );
}
