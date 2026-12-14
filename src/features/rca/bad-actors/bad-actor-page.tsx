import { lazy, Suspense, useEffect, type ReactNode } from 'react';
import { useBadActorReport } from '@/api/v2/queries/bad-actors';
import { usePlantClock } from '@/api/v2/queries/plant-clock';
import type { BadActorReportView } from '@/api/v2/types/bad-actors';
import { Skeleton } from '@/components/ui/skeleton';
import { usePlantSelection } from '@/contexts/PlantSelectionContext';
import { pageNameOf } from '@/features/auth/navigation-items';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { usePlantDates } from '@/features/codes-admin/hooks/use-plant-dates';
import { ReportCard } from '@/features/pla-analytics/components/report-card';
import { ScopePlantTotalNotices } from '@/features/pla-analytics/components/scope-plant-total-note';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { isPlantNotConfigured } from '@/features/ux-kit/plant-clock-refusal';
import { ReportLookContext } from '@/features/ux-kit/report-look';
import { applyParamChange, useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { useSiteWords } from '@/features/ux-kit/use-shows-sites';
import { useCalendarPreference } from '@/lib/dates';
import { RELIABILITY_LOOK } from '../components/reliability-look';
import { RankToggle } from '../reliability/rank-toggle';
import { BadActorFilterFields } from './bad-actor-filters';
import { badActorHelp } from './bad-actor-help';
import { badActorQuery, excludedPeriodsNote, filtersFromParams, paramsFromFilters, RANK_LABELS, rankOptionsFor, reviewWindowText, type BadActorFilters } from './bad-actor-model';
import { BadActorTable } from './bad-actor-table';

const BadActorBars = lazy(() => import('./bad-actor-bars').then((module) => ({ default: module.BadActorBars })));

const PATH = '/reliability/bad-actors';
const EMPTY_TEXT = 'No approved loss or stops in this window.';
const NO_MONTH = 'The plant has no current production month yet: publish a site calendar first.';

/** The card's one "!" (owner P01 D4): the periods the approved totals leave out (ruling 21.4) and the plant-total note. */
function noticeLinesOf(report: BadActorReportView | undefined): string[] {
  const excluded = report ? excludedPeriodsNote(report) : '';
  return excluded ? [`Totals are incomplete: ${excluded}.`] : [];
}

type BadActorQueryResult = ReturnType<typeof useBadActorReport>;
type SetParams = ReturnType<typeof useLatestSearchParams>[1];

/**
 * The default ranking (owner 15 Dec 2026): with no ranking in the address, a window without approved lost quantity opens
 * ranked by Incidents instead, the address replaced (Back stays clean) and nothing said. A ranking chosen is kept.
 */
function useIncidentsFallback(params: URLSearchParams, setParams: SetParams, query: BadActorQueryResult) {
  const report = query.data?.data;
  const empty = !params.has('rankBy') && query.isSuccess && !query.isPlaceholderData && report?.rankBy === 'quantity' && report.items.length === 0;
  useEffect(() => {
    if (!empty) return;
    setParams((latest) => {
      if (latest.has('rankBy')) return latest;
      const next = new URLSearchParams(latest);
      next.set('rankBy', 'stops');
      return next;
    }, { replace: true });
  }, [empty, setParams]);
}

/**
 * The report's choices from the URL (month in the plant calendar, grouping, rank, top), the header unit (owner P03 D3)
 * and the request they make. `latestMonth` is the server's current plant month (`clock.monthKey`, Task 1.8b). Without
 * money the ranking by value reads by quantity (the server refuses it).
 */
function useBadActorScreen(latestMonth: string) {
  const [params, setParams] = useLatestSearchParams();
  const { canViewMoney } = useCapabilities();
  const unitId = usePlantSelection().selection?.unit?.id ?? null;
  const dates = usePlantDates();
  const preference = useCalendarPreference();
  const asked = filtersFromParams(params, latestMonth);
  const filters = canViewMoney || asked.rankBy !== 'value' ? asked : { ...asked, rankBy: 'quantity' as const };
  const query = useBadActorReport(badActorQuery(filters, unitId));
  useIncidentsFallback(params, setParams, query);
  const report = query.data?.data;
  const windowText = report ? reviewWindowText(report, { timeZone: dates.timezone, ...preference }) : undefined;
  // only the keys this choice changes are laid onto the latest address, read from it (filter race)
  const change = (patch: Partial<BadActorFilters>) =>
    setParams((latest) => {
      const base = filtersFromParams(latest, latestMonth);
      return applyParamChange(latest, paramsFromFilters(base), paramsFromFilters({ ...base, ...patch }));
    }, { replace: true });
  return { filters, query, report, windowText, digits: preference.digits, change, withMoney: canViewMoney };
}

/** The page frame (owner 14 Dec 2026): eyebrow "Reliability", the menu name as title, the choices top right; no band, no tab row. */
function BadActorFrame({ actions, children }: { actions?: ReactNode; children: ReactNode }) {
  return (
    <Page width="wide">
      <div className="space-y-4">
        <PageHeader eyebrow="Reliability" title={pageNameOf(PATH)} actions={actions} />
        {children}
      </div>
    </Page>
  );
}

/**
 * `/reliability/bad-actors` (CA8, SME 14 Oct 2026; page 21): the monthly review of the top assets or asset failure modes
 * over the RCA policy's rolling window ending at the end of the review month, ranked on the server by approved lost
 * quantity, approved value or incidents, with each asset's bad-actor trigger and investigation. Choices live in the URL.
 */
export function BadActorPage() {
  const { clock, loading, error, refetch } = usePlantClock();
  const words = useSiteWords();
  if (!clock?.monthKey) {
    // a failed clock is an error with Retry; only a 422 "not set up" refusal or a clock without a month is "not configured"
    const failed = !loading && Boolean(error) && !isPlantNotConfigured(error);
    return (
      <BadActorFrame>
        {failed ? (
          <DataState state="error" error={error} onRetry={refetch} />
        ) : (
          <DataState state={loading ? 'loading' : 'empty'} detail={loading ? undefined : words(NO_MONTH)} />
        )}
      </BadActorFrame>
    );
  }
  return <BadActorScreen latestMonth={clock.monthKey} />;
}

function BadActorScreen({ latestMonth }: { latestMonth: string }) {
  const { filters, query, report, windowText, digits, change, withMoney } = useBadActorScreen(latestMonth);
  const help = report && windowText ? badActorHelp({ report, windowText, digits }) : undefined;
  const rankOptions = rankOptionsFor(withMoney).map((value) => ({ value, label: RANK_LABELS[value] }));
  const basis = windowText && <span data-testid="bad-actor-review-window">Window {windowText}</span>;
  return (
    <BadActorFrame actions={<BadActorFilterFields filters={filters} latestMonth={latestMonth} onChange={change} />}>
      <ReportLookContext.Provider value={RELIABILITY_LOOK}>
        <ReportCard
          title="Top bad actors"
          titleHidden
          help={help}
          basis={basis}
          titleAside={<ScopePlantTotalNotices plantTotal={report?.plantTotal} lines={noticeLinesOf(report)} testId="bad-actor-notices" />}
          filters={<RankToggle value={filters.rankBy} options={rankOptions} onChange={(rankBy) => change({ rankBy })} />}
        >
          <DataState
            state={dataStateOf(query, { isEmpty: report !== undefined && report.items.length === 0 })}
            detail={report?.items.length === 0 ? EMPTY_TEXT : undefined}
            error={query.error}
            onRetry={() => void query.refetch()}
          >
            {report && (
              <div className="space-y-3" data-testid="bad-actor-report" data-rank-by={report.rankBy}>
                <Suspense fallback={<Skeleton className="h-40 w-full" />}>
                  <BadActorBars report={report} />
                </Suspense>
                <BadActorTable report={report} withMoney={withMoney} />
              </div>
            )}
          </DataState>
        </ReportCard>
      </ReportLookContext.Provider>
    </BadActorFrame>
  );
}
