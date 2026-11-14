import { useMemo } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { AnalysisSnapshotContext } from '@/features/analysis-navigation/analysis-snapshot-context';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { ReportExportProvider } from '@/features/ops-reports/components/report-export-slot';
import { PageFootStrip } from '@/features/ux-kit/band';
import { DataState } from '@/features/ux-kit/data-state';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { Page } from '@/features/ux-kit/page-layout';
import { EventHubEnvProvider } from '@/features/event-hub/event-hub-env';
import { useEventHubEnv } from '@/features/event-hub/use-event-hub-env';
import { useAnalyticsScope } from '../hooks/use-analytics-scope';
import { useProductionDayStart } from '../hooks/use-production-day-start';
import type { AnalyticsScope } from '../model/analytics-scope';
import { unitsLabel } from '../model/links';
import { ReportChrome } from '../components/report-chrome';
import { defaultViewFor, nextReportOf, OPERATOR_VIEW, reportTypesFor, viewOf } from './report-catalog';
import { ReportBand } from './report-band';
import { ReportViewBody } from './report-view-body';
import { ReportsHeader } from './reports-header';

const MAX_UNITS = 100;

/**
 * Reports (plan 3.6 step 4; page 40): named units (always sent), periods by their plant dates, approved-only or
 * approved-else-draft revisions. The band picks the report type, then the report; the report is in the URL (`?view=`,
 * its type derived), so Back and shared links keep it. Readers without analysis roles reach the Shift handover alone
 * (owner D22, Ask 3); the page opens on Daily production (Ask 2).
 */
export function ReportsV2Page() {
  const tenantId = useV2TenantId();
  const [params] = useSearchParams();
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

/** Waits for the units and the plant's production-day start: the default window is written to the URL once, in whole production days. */
function ReportsScreen() {
  const env = useEventHubEnv();
  const day = useProductionDayStart();
  if (env.unitsLoading || day.loading) return <DataState state="loading" />;
  return <ReportsBody dayStart={day.dayStart} />;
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
  const [params, setParams] = useSearchParams();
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

function ReportsBody({ dayStart }: { dayStart: string }) {
  const env = useEventHubEnv();
  // SME R12: management reports default to approved figures; provisional is an explicit choice.
  // DECISIONS 2026-10-19: a rolling window is whole production days (never the current clock time).
  const { scope, change } = useAnalyticsScope({ approvedByDefault: true, productionDays: { timeZone: env.timezone, dayStart } });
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
