import { useMemo } from 'react';
import { useSiteWords } from '@/features/ux-kit/use-shows-sites';
import { Link, Navigate } from 'react-router-dom';
import { usePlantClock, usePlantDayRange } from '@/api/v2/queries/plant-clock';
import { isPlantNotConfigured } from '@/features/ux-kit/plant-clock-refusal';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { AnalysisSnapshotContext } from '@/features/analysis-navigation/analysis-snapshot-context';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { ReportExportProvider } from '@/features/ops-reports/components/report-export-slot';
import { PageFootStrip } from '@/features/ux-kit/band';
import { DataState } from '@/features/ux-kit/data-state';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { Page } from '@/features/ux-kit/page-layout';
import { EventHubEnvProvider } from '@/features/event-hub/event-hub-env';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { addCalendarDays } from '@/lib/dates';
import { useAnalyticsScope } from '../hooks/use-analytics-scope';
import type { AnalyticsScope } from '../model/analytics-scope';
import { unitsLabel } from '../model/links';
import type { PlantDay } from '@/api/v2/types/plant-clock';
import { ReportChrome } from '../components/report-chrome';
import { defaultViewFor, nextReportOf, OPERATOR_VIEW, reportTypesFor, viewOf } from './report-catalog';
import { ReportBand } from './report-band';
import { ReportViewBody } from './report-view-body';
import { ReportsHeader } from './reports-header';

const MAX_UNITS = 100;
/** Production days back from today the server cuts for snapping rolling windows: twice the longest preset (90 days). */
const SNAP_SPAN_DAYS = 180;
const NO_DAY_START = 'The plant has no production day start yet: publish a site calendar to see its reports.';

/**
 * Reports (plan 3.6 step 4; page 40): named units (always sent), periods by their plant dates, approved-only or
 * approved-else-draft revisions. The band picks the report type, then the report; the report is in the URL (`?view=`,
 * its type derived), so Back and shared links keep it. Readers without analysis roles reach the Shift handover alone
 * (owner D22, Ask 3); the page opens on Daily production (Ask 2).
 */
export function ReportsV2Page() {
  const tenantId = useV2TenantId();
  const [params] = useLatestSearchParams();
  if (params.get('view') === 'activity') {
    const search = new URLSearchParams({ view: 'work-summary' });
    for (const key of ['from', 'to']) {
      const value = params.get(key);
      if (value) search.set(key, value);
    }
    return <Navigate to={{ pathname: '/audit', search: `?${search}` }} replace />;
  }
  if (!tenantId) return <DataState state="no-permission" detail="Choose a plant to see its reports." />;
  return (
    <EventHubEnvProvider tenantId={tenantId}>
      <ReportsScreen />
    </EventHubEnvProvider>
  );
}

/**
 * Waits for the units, the server plant clock and its recent production days (Task 1.8b): the default window is
 * written to the URL once, in whole production days cut by the server. No day start configured: said, never midnight.
 */
function ReportsScreen() {
  const env = useEventHubEnv();
  const words = useSiteWords();
  const { clock, loading, error, refetch, days } = useRecentPlantDays();
  if (env.unitsLoading || loading) return <DataState state="loading" />;
  // a failed clock is an error with Retry; only a 422 "not set up" refusal or a clock without a day start is "not configured"
  if (error && !isPlantNotConfigured(error)) return <DataState state="error" error={error} onRetry={refetch} />;
  if (!clock?.dayStart) return <DataState state="empty" detail={words(NO_DAY_START)} />;
  return <ReportsBody dayStart={clock.dayStart} days={days} />;
}

/** The plant clock and the server's last `SNAP_SPAN_DAYS` production days up to today (the rolling windows snap to them). */
function useRecentPlantDays() {
  const { clock, loading, error, refetch } = usePlantClock();
  const today = clock?.operationalDate ?? null;
  const recent = usePlantDayRange(today ? addCalendarDays(today, -SNAP_SPAN_DAYS) : null, today);
  return { clock, loading: loading || recent.loading, error, refetch, days: recent.range?.days };
}

/** The report's own refusal for a reader whose roles include only the Shift handover (page 40 ruling 23). */
function OnlyShiftHandover({ params }: { params: URLSearchParams }) {
  const search = new URLSearchParams(params);
  search.set('view', OPERATOR_VIEW);
  return (
    <div className="rounded-lg border bg-card p-4 text-sm" role="status" data-testid="reports-shift-only">
      Your roles in this plant include only the Shift handover.{' '}
      <Link to={{ search: `?${search}` }} className="font-medium text-primary hover:underline">
        Shift handover
        <ExitGlyph />
      </Link>
    </div>
  );
}

/** The shown report, the reader's report types, and the view switch (`?view=`, other parameters kept). */
function useReportView() {
  const { canViewAnalysis } = useCapabilities();
  const [params, setParams] = useLatestSearchParams();
  const requested = params.get('view');
  const view = requested ? viewOf(requested) : defaultViewFor(canViewAnalysis);
  const types = reportTypesFor(canViewAnalysis);
  const chooseView = (next: string) =>
    setParams((current) => {
      const copy = new URLSearchParams(current);
      copy.set('view', next);
      return copy;
    });
  const nextSearch = (key: string) => {
    const copy = new URLSearchParams(params);
    copy.set('view', key);
    return `?${copy}`;
  };
  return { view, types, params, chooseView, nextSearch, allowed: types.some((type) => type.views.includes(view)) };
}

function ReportsBody({ dayStart, days }: { dayStart: string; days: readonly PlantDay[] | undefined }) {
  const env = useEventHubEnv();
  // SME R12: management reports default to approved figures; provisional is an explicit choice.
  // DECISIONS 2026-10-19: a rolling window is whole production days (never the current clock time), cut by the server.
  const { scope, change } = useAnalyticsScope({ approvedByDefault: true, productionDays: days });
  const { view, types, params, chooseView, nextSearch, allowed } = useReportView();
  const allUnits = env.units.map((unit) => unit.id).sort();
  const named: AnalyticsScope = { ...scope, unitIds: scope.unitIds.length > 0 || allUnits.length > MAX_UNITS ? scope.unitIds : allUnits };
  const snapshot = useMemo(
    () => ({ scopeLabel: `${unitsLabel(scope.unitIds, env.unitName)} · ${scope.windowLabel}`, timezone: env.timezone, timezoneIsFallback: env.timezoneIsFallback }),
    [scope.unitIds, scope.windowLabel, env],
  );
  const next = allowed ? nextReportOf(view, types) : null;
  return (
    <Page width="wide">
      <ReportsHeader />
      <ReportExportProvider>
        <div className="space-y-4" data-testid="reports-v2">
          <div className="print:hidden">
            <ReportBand scope={scope} onChange={change} view={allowed ? view : OPERATOR_VIEW} types={types} onView={chooseView} dayStart={dayStart} />
          </div>
          {/* the snapshot context: each card states incomplete data once and its help holds the data basis (page 40 ruling 7) */}
          <AnalysisSnapshotContext.Provider value={snapshot}>
            <ReportChrome approvedOnly={scope.approvedOnly} ownEmpty>
              {allowed ? <ReportViewBody view={view} scope={named} dayStart={dayStart} /> : <OnlyShiftHandover params={params} />}
            </ReportChrome>
          </AnalysisSnapshotContext.Provider>
          {next && <PageFootStrip testId="reports-foot" next={{ to: { search: nextSearch(next.key) }, label: next.label }} />}
        </div>
      </ReportExportProvider>
    </Page>
  );
}
