import { useRcaCauseReport } from '@/api/v2/queries/rca-cause-report';
import type { RcaCauseReportSort } from '@/api/v2/types/rca-cause-report';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { applyParamChange, useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { ReportCard } from '@/features/pla-analytics/components/report-card';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { ReportLookContext } from '@/features/ux-kit/report-look';
import { RELIABILITY_LOOK } from '../components/reliability-look';
import { RankToggle } from '../reliability/rank-toggle';
import { ReliabilityFootStrip } from '../reliability/reliability-foot-strip';
import { ReliabilityFrame } from '../reliability/reliability-frame';
import { CauseReportBand } from './cause-report-band';
import { causeReportHelp } from './cause-report-help';
import { causeReportQuery, filtersFromParams, paramsFromFilters, SORT_LABELS, type CauseReportFilters } from './cause-report-model';
import { CauseReportTable } from './cause-report-table';

const EMPTY_TEXT = 'No investigation in this selection names a cause code of the library yet.';
const SORT_OPTIONS = (Object.keys(SORT_LABELS) as RcaCauseReportSort[]).map((value) => ({ value, label: SORT_LABELS[value] }));

/** The ranking's choices from the URL and its request; without money the ranking is by investigations only. */
function useCauseReportScreen() {
  const [params, setParams] = useLatestSearchParams();
  const { canViewMoney } = useCapabilities();
  const filters = filtersFromParams(params);
  const effective = canViewMoney ? filters : { ...filters, sort: 'cases' as const };
  const query = useRcaCauseReport(causeReportQuery(effective));
  // only the keys this choice changes are laid onto the latest address, read from it (filter race)
  const change = (patch: Partial<CauseReportFilters>) =>
    setParams((latest) => {
      const base = filtersFromParams(latest);
      return applyParamChange(latest, new URLSearchParams(paramsFromFilters(base)), new URLSearchParams(paramsFromFilters({ ...base, ...patch })));
    }, { replace: true });
  return { filters: effective, withMoney: canViewMoney, query, report: query.data, change };
}

/**
 * `/reliability/causes` (item 1.1; page 22): catalogue causes ranked on the server by the investigations naming them,
 * every investigation to date, with the approved loss of those investigations in USD; the count drills
 * to the investigations. In the Asset reliability frame: one band line (Units, cause kind), one card with the rank toggle
 * (money roles) and one help, the scope once in the foot strip. Choices live in the URL; order and figures are the
 * server's.
 */
export function CauseReportPage() {
  const { filters, withMoney, query, report, change } = useCauseReportScreen();
  // one option is no choice: without money the ranking is by investigations and no toggle is drawn (ruling 22.2)
  const toggle = withMoney ? <RankToggle value={filters.sort} options={SORT_OPTIONS} onChange={(sort) => change({ sort })} /> : undefined;
  const help = report ? causeReportHelp({ view: report.view, basis: report.basis, withMoney }) : undefined;
  return (
    <ReliabilityFrame title="Recurring causes" foot={<ReliabilityFootStrip scope="All investigations to date" />}>
      <CauseReportBand filters={filters} onChange={change} />
      <ReportLookContext.Provider value={RELIABILITY_LOOK}>
        <ReportCard title="Top recurring causes" titleHidden actions={toggle} help={help}>
          <DataState
            state={dataStateOf(query, { isEmpty: report !== undefined && report.items.length === 0 })}
            detail={report?.items.length === 0 ? EMPTY_TEXT : undefined}
            error={query.error}
            onRetry={() => void query.refetch()}
          >
            {report && (
              <div data-testid="cause-report">
                <CauseReportTable items={report.items} withMoney={withMoney} />
              </div>
            )}
          </DataState>
        </ReportCard>
      </ReportLookContext.Provider>
    </ReliabilityFrame>
  );
}
