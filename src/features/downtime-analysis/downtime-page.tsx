import { lazy, Suspense, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';
import { DOWNTIME_PAGES, type DowntimeView } from '@/features/analysis-navigation/analysis-pages';
import { CloseStopDialog } from '@/features/event-hub/components/close-stop-dialog';
import { CodeEventDialog } from '@/features/event-hub/components/code-event-dialog';
import { EventHubFrame } from '@/features/event-hub/event-hub-frame';
import { ViewRow } from '@/features/pla-analytics/components/view-row';
import { useViewSlots, ViewSlotsContext } from '@/features/pla-analytics/components/view-slots-context';
import { Page } from '@/features/ux-kit/page-layout';
import { DowntimeFiltersBar } from './components/downtime-filters-bar';
import { DowntimePageHead } from './components/downtime-header';
import { useDowntimeScreen } from './hooks/use-downtime-screen';
import type { DowntimeViewSpec } from './model/page-modes';
import { filtersFitTopRight } from './model/shown-filters';

const PAGES = {
  overview: lazy(() => import('./pages/overview-page').then((module) => ({ default: module.DowntimeOverviewPage }))),
  stops: lazy(() => import('./pages/stops-page').then((module) => ({ default: module.DowntimeStopsPage }))),
  causes: lazy(() => import('./pages/causes-page').then((module) => ({ default: module.DowntimeCausesPage }))),
  trends: lazy(() => import('./pages/trends-page').then((module) => ({ default: module.DowntimeTrendsPage }))),
  reliability: lazy(() => import('./pages/reliability-page').then((module) => ({ default: module.DowntimeReliabilityPage }))),
};

export function DowntimeAnalysisPage() {
  const { pathname } = useLocation();
  const view = DOWNTIME_PAGES.find((page) => page.path === pathname)?.key ?? 'overview';
  return <EventHubFrame noTenantText="Choose a plant to analyse its downtime."><DowntimeScreen view={view} /></EventHubFrame>;
}

/** The page's row of views, top right; a skeleton holds its place while Causes & Pareto waits for the accounting mode. */
function viewRowOf(views: DowntimeViewSpec | undefined, waiting: boolean): ReactNode {
  if (!views) return null;
  if (waiting) return <Skeleton className="h-9 w-72" data-testid="views-loading" />;
  return <ViewRow param={views.param} options={views.options} label={views.label} />;
}

/**
 * One Downtime page (owner 13 Dec 2026, the PLA pattern): no page tabs (the sidebar lists the pages), the eyebrow and the
 * page's label, the filters top right when they are three at most (Reliability) — or, on a page of views (Stops, Causes, Trends), the views top right and one filter
 * row under the title that also holds the view's own fields and action (`ViewFields` / `ViewAction`). No export on the
 * page (Reports exports). While Causes & Pareto waits for the plant's accounting mode a skeleton holds its cards' place.
 */
function DowntimeScreen({ view }: { view: DowntimeView }) {
  const screen = useDowntimeScreen(view);
  const { filters, change, settings, views, bundle, status, waiting, params } = screen;
  const slots = useViewSlots();
  const row = views ? slots : undefined;
  const Content = PAGES[view];
  const showSchedule = params.get('presentation') !== 'timeline' || view !== 'stops';
  const topRight = !views && filtersFitTopRight({ scope: settings.scope, showTrend: settings.showTrend, showSchedule });
  const bar = <DowntimeFiltersBar filters={filters} onChange={change} onClearDates={screen.clearDates} scope={settings.scope} showTrend={settings.showTrend} showSchedule={showSchedule} row={row} topRight={topRight} />;
  return (
    <Page width="wide">
      <div className="space-y-5" data-testid="downtime-analysis" data-view={view}>
        <DowntimePageHead title={settings.page.label} viewRow={viewRowOf(views, waiting)} filters={bar} filtersTopRight={topRight} />
        <ViewSlotsContext.Provider value={row ? row.targets : null}>
          {waiting ? (
            <Skeleton className="h-64 w-full" data-testid="causes-mode-loading" />
          ) : (
            <Suspense fallback={<Skeleton className="h-64 w-full" />}>
              <Content filters={filters} bundle={bundle} onChange={change} onClose={screen.setClosing} onCode={screen.setCoding} status={status} />
            </Suspense>
          )}
        </ViewSlotsContext.Provider>
        {screen.closing && <CloseStopDialog event={screen.closing} onClose={() => screen.setClosing(null)} onDone={() => screen.setClosing(null)} />}
        {screen.coding && <CodeEventDialog event={screen.coding} onClose={() => screen.setCoding(null)} onDone={() => screen.setCoding(null)} />}
      </div>
    </Page>
  );
}
