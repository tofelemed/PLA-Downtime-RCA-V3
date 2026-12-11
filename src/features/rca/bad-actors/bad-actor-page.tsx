import { useBadActorReport } from '@/api/v2/queries/bad-actors';
import { useSiteWords } from '@/features/ux-kit/use-shows-sites';
import { ScopePlantTotalNote } from '@/features/pla-analytics/components/scope-plant-total-note';
import { usePlantClock } from '@/api/v2/queries/plant-clock';
import { isPlantNotConfigured } from '@/features/ux-kit/plant-clock-refusal';
import { applyParamChange, useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import type { BadActorRankBy, BadActorReportView } from '@/api/v2/types/bad-actors';
import { usePlantDates } from '@/features/codes-admin/hooks/use-plant-dates';
import { ReportCard } from '@/features/pla-analytics/components/report-card';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { ReportLookContext, WarningNote } from '@/features/ux-kit/report-look';
import { useCalendarPreference } from '@/lib/dates';
import { RELIABILITY_LOOK } from '../components/reliability-look';
import { RankToggle } from '../reliability/rank-toggle';
import { ReliabilityFootStrip } from '../reliability/reliability-foot-strip';
import { ReliabilityFrame } from '../reliability/reliability-frame';
import { BadActorBand } from './bad-actor-band';
import { badActorHelp } from './bad-actor-help';
import { badActorQuery, excludedPeriodsNote, filtersFromParams, paramsFromFilters, RANK_LABELS, reviewWindowText, type BadActorFilters } from './bad-actor-model';
import { BadActorTable } from './bad-actor-table';

const EMPTY_TEXT = 'No approved loss or stops in this window.';
const NO_MONTH = 'The plant has no current production month yet: publish a site calendar first.';
const RANK_OPTIONS = (Object.keys(RANK_LABELS) as BadActorRankBy[]).map((value) => ({ value, label: RANK_LABELS[value] }));

/** Which periods the approved totals leave out (ruling 21.4): one warning note above the table and the empty text alike. */
function ExcludedNote({ report }: { report: BadActorReportView }) {
  const excluded = excludedPeriodsNote(report);
  if (!excluded) return null;
  return (
    <WarningNote lead="Totals are incomplete:" testId="bad-actor-excluded">
      {excluded}.
    </WarningNote>
  );
}

/**
 * The report's choices from the URL (month in the plant calendar, grouping, rank, top) and the request they make.
 * `latestMonth` is the server's current plant month (`clock.monthKey`, Task 1.8b), never the browser's.
 */
function useBadActorScreen(latestMonth: string) {
  const [params, setParams] = useLatestSearchParams();
  const dates = usePlantDates();
  const preference = useCalendarPreference();
  const filters = filtersFromParams(params, latestMonth);
  const query = useBadActorReport(badActorQuery(filters));
  const report = query.data?.data;
  const windowText = report ? reviewWindowText(report, { timeZone: dates.timezone, ...preference }) : undefined;
  // only the keys this choice changes are laid onto the latest address, read from it (filter race)
  const change = (patch: Partial<BadActorFilters>) =>
    setParams((latest) => {
      const base = filtersFromParams(latest, latestMonth);
      return applyParamChange(latest, paramsFromFilters(base), paramsFromFilters({ ...base, ...patch }));
    }, { replace: true });
  return { filters, query, report, windowText, digits: preference.digits, change };
}

/**
 * `/reliability/bad-actors` (CA8, SME 14 Oct 2026; page 21): the monthly review of the top assets or asset failure modes
 * over the RCA policy's rolling window, ranked on the server by approved lost quantity, approved value or incidents,
 * with each asset's bad-actor trigger and investigation. In the Asset reliability frame: the band (review month, then
 * grouping and top), one card with the rank toggle and one help, the window once in the foot strip. Choices live in
 * the URL.
 */
export function BadActorPage() {
  const { clock, loading, error, refetch } = usePlantClock();
  const words = useSiteWords();
  if (!clock?.monthKey) {
    // a failed clock is an error with Retry; only a 422 "not set up" refusal or a clock without a month is "not configured"
    const failed = !loading && Boolean(error) && !isPlantNotConfigured(error);
    return (
      <ReliabilityFrame title="Bad actors" foot={<ReliabilityFootStrip />}>
        {failed ? (
          <DataState state="error" error={error} onRetry={refetch} />
        ) : (
          <DataState state={loading ? 'loading' : 'empty'} detail={loading ? undefined : words(NO_MONTH)} />
        )}
      </ReliabilityFrame>
    );
  }
  return <BadActorScreen latestMonth={clock.monthKey} />;
}

function BadActorScreen({ latestMonth }: { latestMonth: string }) {
  const { filters, query, report, windowText, digits, change } = useBadActorScreen(latestMonth);
  const help = report && windowText ? badActorHelp({ report, windowText, digits }) : undefined;
  return (
    <ReliabilityFrame title="Bad actors" foot={<ReliabilityFootStrip scope={windowText} />}>
      <BadActorBand filters={filters} latestMonth={latestMonth} onChange={change} />
      <ReportLookContext.Provider value={RELIABILITY_LOOK}>
        <ReportCard title="Top bad actors" titleHidden help={help} actions={<RankToggle value={filters.rankBy} options={RANK_OPTIONS} onChange={(rankBy) => change({ rankBy })} />}>
          {report && <ExcludedNote report={report} />}
          <ScopePlantTotalNote plantTotal={report?.plantTotal} />
          <DataState
            state={dataStateOf(query, { isEmpty: report !== undefined && report.items.length === 0 })}
            detail={report?.items.length === 0 ? EMPTY_TEXT : undefined}
            error={query.error}
            onRetry={() => void query.refetch()}
          >
            {report && (
              <div data-testid="bad-actor-report" data-rank-by={report.rankBy}>
                <BadActorTable report={report} />
              </div>
            )}
          </DataState>
        </ReportCard>
      </ReportLookContext.Provider>
    </ReliabilityFrame>
  );
}
