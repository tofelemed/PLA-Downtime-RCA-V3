import { useCallback, useMemo } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { useSiteWords } from '@/features/ux-kit/use-shows-sites';
import { usePlantClock, usePlantDayRange } from '@/api/v2/queries/plant-clock';
import { isPlantNotConfigured } from '@/features/ux-kit/plant-clock-refusal';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { AnalysisSnapshotContext } from '@/features/analysis-navigation/analysis-snapshot-context';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { ReportExportProvider } from '@/features/ops-reports/components/report-export-slot';
import { DataState } from '@/features/ux-kit/data-state';
import { Page } from '@/features/ux-kit/page-layout';
import { EventHubEnvProvider } from '@/features/event-hub/event-hub-env';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { addCalendarDays } from '@/lib/dates';
import { useHeaderUnitSync } from '../hooks/use-header-unit-sync';
import type { AnalyticsScope } from '../model/analytics-scope';
import { unitsLabel } from '../model/links';
import type { PlantDay } from '@/api/v2/types/plant-clock';
import { ReportChrome } from '../components/report-chrome';
import { reportTypeOf, reportTypePath, reportTypesFor, typeOfView, viewOf, type ReportType } from './report-catalog';
import { ReportBand } from './report-band';
import { ReportViewBody } from './report-view-body';
import { ReportsHeader } from './reports-header';
import { ReportsLanding } from './reports-landing';
import { useReportScope } from './use-report-scope';

const MAX_UNITS = 100;
/**
 * Production days back from today the server cuts for snapping the header window: the longest preset (1 year) and a
 * few steps back, inside the server's 400-day range limit (REPORT_MAX_WINDOW_DAYS).
 */
const SNAP_SPAN_DAYS = 398;
const NO_DAY_START = 'The plant has no production day start yet: publish a site calendar to see its reports.';
const NO_PLANT = 'Choose a plant to see its reports.';

/** `?view=activity` (the old activity report) lives in the audit log's work summary. */
function activityRedirect(params: URLSearchParams) {
  const search = new URLSearchParams({ view: 'work-summary' });
  for (const key of ['from', 'to']) {
    const value = params.get(key);
    if (value) search.set(key, value);
  }
  return <Navigate to={{ pathname: '/audit', search: `?${search}` }} replace />;
}

/** `/reports` and `/reports/:type` (one lazy page for both routes): the type cards, or one type's reports. */
export function ReportsV2Page() {
  return useParams().type ? <ReportTypeV2Page /> : <ReportsLandingPage />;
}

/**
 * `/reports` (owner 13 Dec 2026): one card per report type. An older link that names a report (`?view=`) opens that
 * report on its type's page, every other parameter kept.
 */
function ReportsLandingPage() {
  const tenantId = useV2TenantId();
  const { canViewAnalysis } = useCapabilities();
  const [params] = useLatestSearchParams();
  const view = params.get('view');
  if (view === 'activity') return activityRedirect(params);
  if (view) return <Navigate to={{ pathname: reportTypePath(typeOfView(viewOf(view)).key), search: `?${params}` }} replace />;
  if (!tenantId) return <DataState state="no-permission" detail={NO_PLANT} />;
  return <ReportsLanding types={reportTypesFor(canViewAnalysis)} />;
}

/**
 * `/reports/:type` (owner 13 Dec 2026): the reports of one type, the report in the URL (`?view=`, the type's first
 * report by default). A type the reader may not open goes back to the cards (operators: the Shift handover alone, D22).
 */
function ReportTypeV2Page() {
  const tenantId = useV2TenantId();
  const { canViewAnalysis } = useCapabilities();
  const type = reportTypeOf(useParams().type, reportTypesFor(canViewAnalysis));
  if (!type) return <Navigate to="/reports" replace />;
  if (!tenantId) return <DataState state="no-permission" detail={NO_PLANT} />;
  return (
    <EventHubEnvProvider tenantId={tenantId}>
      <ReportsScreen type={type} />
    </EventHubEnvProvider>
  );
}

/**
 * Waits for the units, the server plant clock and its recent production days (Task 1.8b): the header window is cut in
 * whole production days by the server. No day start configured: said, never midnight.
 */
function ReportsScreen({ type }: { type: ReportType }) {
  const env = useEventHubEnv();
  const words = useSiteWords();
  const { clock, loading, error, refetch, days } = useRecentPlantDays();
  if (env.unitsLoading || loading) return <DataState state="loading" />;
  // a failed clock is an error with Retry; only a 422 "not set up" refusal or a clock without a day start is "not configured"
  if (error && !isPlantNotConfigured(error)) return <DataState state="error" error={error} onRetry={refetch} />;
  if (!clock?.dayStart) return <DataState state="empty" detail={words(NO_DAY_START)} />;
  return <ReportsBody type={type} dayStart={clock.dayStart} days={days} />;
}

/** The plant clock and the server's last `SNAP_SPAN_DAYS` production days up to today (the header window snaps to them). */
function useRecentPlantDays() {
  const { clock, loading, error, refetch } = usePlantClock();
  const today = clock?.operationalDate ?? null;
  const recent = usePlantDayRange(today ? addCalendarDays(today, -SNAP_SPAN_DAYS) : null, today);
  return { clock, loading: loading || recent.loading, error, refetch, days: recent.range?.days };
}

/** The shown report of the type (`?view=`, else its first) and the switch (other parameters kept). */
function useTypeView(type: ReportType) {
  const [params, setParams] = useLatestSearchParams();
  const requested = params.get('view');
  const view = requested && type.views.includes(requested) ? requested : type.views[0];
  const chooseView = (next: string) =>
    setParams((current) => {
      const copy = new URLSearchParams(current);
      copy.set('view', next);
      return copy;
    });
  return { view, chooseView };
}

function ReportsBody({ type, dayStart, days }: { type: ReportType; dayStart: string; days: readonly PlantDay[] | undefined }) {
  const env = useEventHubEnv();
  const { scope, change, custom, clearCustom } = useReportScope(days);
  const { view, chooseView } = useTypeView(type);
  const onUnits = useCallback((unitIds: string[]) => change({ unitIds }), [change]);
  useHeaderUnitSync(scope.unitIds.length > 0, onUnits);
  const allUnits = env.units.map((unit) => unit.id).sort();
  const named: AnalyticsScope = { ...scope, unitIds: scope.unitIds.length > 0 || allUnits.length > MAX_UNITS ? scope.unitIds : allUnits };
  const snapshot = useMemo(
    () => ({ scopeLabel: `${unitsLabel(scope.unitIds, env.unitName)} · ${scope.windowLabel}`, timezone: env.timezone, timezoneIsFallback: env.timezoneIsFallback }),
    [scope.unitIds, scope.windowLabel, env],
  );
  return (
    <Page width="wide">
      <ReportExportProvider>
        <ReportsHeader type={type} />
        <div className="space-y-4" data-testid="reports-v2">
          <div className="print:hidden">
            <ReportBand scope={scope} onChange={change} view={view} type={type} onView={chooseView} dayStart={dayStart} custom={custom} onClearCustom={clearCustom} />
          </div>
          <AnalysisSnapshotContext.Provider value={snapshot}>
            <ReportChrome approvedOnly={scope.approvedOnly} ownEmpty>
              <ReportViewBody view={view} scope={named} dayStart={dayStart} />
            </ReportChrome>
          </AnalysisSnapshotContext.Provider>
        </div>
      </ReportExportProvider>
    </Page>
  );
}
