import { lazy, Suspense } from 'react';
import { useLocation } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';
import { AnalysisModeSelect } from '@/features/analysis-navigation/analysis-mode-select';
import { AnalysisPageNav } from '@/features/analysis-navigation/analysis-page-nav';
import { DOWNTIME_PAGES, type DowntimeView } from '@/features/analysis-navigation/analysis-pages';
import { CloseStopDialog } from '@/features/event-hub/components/close-stop-dialog';
import { CodeEventDialog } from '@/features/event-hub/components/code-event-dialog';
import { EventHubFrame } from '@/features/event-hub/event-hub-frame';
import { PlaFootStrip } from '@/features/pla-analytics/components/pla-foot-strip';
import { ViewRow } from '@/features/pla-analytics/components/view-row';
import { Page } from '@/features/ux-kit/page-layout';
import { DowntimeExport } from './components/downtime-export';
import { DowntimeFiltersBar } from './components/downtime-filters-bar';
import { DowntimeHeader } from './components/downtime-header';
import { useDowntimeScreen } from './hooks/use-downtime-screen';
import { DOWNTIME_MODES } from './model/page-modes';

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

/** The page's mode select, labelled until its phase (Trends: page 16), its label beside it so the filters line keeps one height. */
function ModeSelect({ view }: { view: DowntimeView }) {
  const spec = DOWNTIME_MODES[view];
  return spec ? <AnalysisModeSelect param={spec.param} label={spec.label} options={spec.options} /> : null;
}

/**
 * One Downtime page (page 13 rulings 1–8): the header (eyebrow and the tab's label), the tab row, the page's views row
 * where it has one (page 14 ruling 1, page 15 ruling 1), the downtime band with the export at its far end on the snapshot
 * pages, the page's cards, and the foot strip with the window once and the next view, then the next tab. While Causes &
 * Pareto waits for the plant's accounting mode, a skeleton holds the place of its views, cards and foot strip (ruling 3).
 */
function DowntimeScreen({ view }: { view: DowntimeView }) {
  const screen = useDowntimeScreen(view);
  const { env, filters, change, settings, views, bundle, snapshot, status, waiting, params } = screen;
  const Content = PAGES[view];
  const showSchedule = params.get('presentation') !== 'timeline' || view !== 'stops';
  return (
    <Page width="wide">
      <div className="space-y-5" data-testid="downtime-analysis">
        <DowntimeHeader title={settings.page.label} />
        <AnalysisPageNav label="Downtime analysis pages" pages={DOWNTIME_PAGES} />
        {views && !waiting && <ViewRow param={views.param} options={views.options} label={views.label} />}
        <DowntimeFiltersBar filters={filters} onChange={change} scope={settings.scope} showTrend={settings.showTrend} showSchedule={showSchedule} mode={DOWNTIME_MODES[view] ? <ModeSelect view={view} /> : undefined} end={settings.bundled ? <DowntimeExport filters={filters} snapshot={snapshot} /> : undefined} />
        {waiting ? (
          <Skeleton className="h-64 w-full" data-testid="causes-mode-loading" />
        ) : (
          <Suspense fallback={<Skeleton className="h-64 w-full" />}>
            <Content filters={filters} bundle={bundle} onChange={change} onClose={screen.setClosing} onCode={screen.setCoding} status={status} />
          </Suspense>
        )}
        {!waiting && <PlaFootStrip scope={{ from: filters.from, to: filters.to }} timeZone={env.timezone} pages={DOWNTIME_PAGES} views={views} testId="downtime-foot-strip" />}
        {screen.closing && <CloseStopDialog event={screen.closing} onClose={() => screen.setClosing(null)} onDone={() => screen.setClosing(null)} />}
        {screen.coding && <CodeEventDialog event={screen.coding} onClose={() => screen.setCoding(null)} onDone={() => screen.setCoding(null)} />}
      </div>
    </Page>
  );
}
