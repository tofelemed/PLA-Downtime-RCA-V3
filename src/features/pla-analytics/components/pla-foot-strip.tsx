import { useLocation } from 'react-router-dom';
import { usePlantClockDay } from '@/features/ux-kit/use-plant-clock-day';
import { analysisHref } from '@/features/analysis-navigation/analysis-pages';
import { PageFootStrip } from '@/features/ux-kit/band';
import { useLatestLinkClick } from '@/features/ux-kit/use-latest-link-click';
import { formatShortDateRange, useCalendarPreference } from '@/lib/dates';
import { nextViewMode, viewHref, type ViewChoice } from '../model/view-modes';
import { plantDaysOf } from '../model/window-range';

export interface PlaFootStripProps {
  /** the window the page's figures cover (a PLA scope or the Downtime filters: both carry `from` / `to`) */
  scope: { from: string; to: string };
  timeZone: string;
  /** the tab row's pages in their order (the same list the user sees) */
  pages: readonly { path: string; label: string }[];
  /** the page's row of views (`?breakdown=` …): the strip steps through them before the next page; `reset` as the row */
  views?: ViewChoice;
  /** false on a page that shows the declared note instead of figures: no band, so no window to state (batch B1 check) */
  withWindow?: boolean;
  /** the strip's test id (default `pla-foot-strip`; the Downtime pages use their own, page 13 ruling 2) */
  testId?: string;
}

/**
 * The PLA foot strip (owner page pattern, 11 Nov 2026): the window once, in plant production days ("12 Oct –
 * 11 Nov 2026"), and "Next: X →" with the same scope: the following view of the page's row of views, then the
 * following tab; none after the last tab. A declared capacity page keeps only "Next" (`withWindow` false).
 */
export function PlaFootStrip({ scope, timeZone, pages, views, withWindow = true, testId = 'pla-foot-strip' }: PlaFootStripProps) {
  const location = useLocation();
  const pref = useCalendarPreference();
  const dayStart = usePlantClockDay().dayStart;
  const days = plantDaysOf({ from: scope.from, to: scope.to }, timeZone, dayStart);
  const index = pages.findIndex((page) => page.path === location.pathname);
  const following = index >= 0 ? pages[index + 1] : undefined;
  const nextView = views ? nextViewMode(views.options, new URLSearchParams(location.search).get(views.param)) : null;
  const latestClick = useLatestLinkClick();
  const target = (address: { pathname: string; search: string }) =>
    nextView && views ? viewHref(address, views, nextView.value) : following ? analysisHref(following.path, address) : address.pathname;
  const label = nextView && views ? nextView.label : following?.label;
  const next = label ? { to: target(location), label, onClick: latestClick(target) } : undefined;
  return (
    <PageFootStrip
      testId={testId}
      summary={withWindow ? formatShortDateRange(days.start, days.end, pref) : undefined}
      next={next}
    />
  );
}
