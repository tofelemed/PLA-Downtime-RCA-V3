import { lazy, Suspense, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useRcaCauseReport } from '@/api/v2/queries/rca-cause-report';
import type { RcaCauseReportItemView, RcaCauseReportSort } from '@/api/v2/types/rca-cause-report';
import { Skeleton } from '@/components/ui/skeleton';
import { usePlantSelection } from '@/contexts/PlantSelectionContext';
import { pageNameOf } from '@/features/auth/navigation-items';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { NoticesGlyph } from '@/features/pla-analytics/components/notices-glyph';
import { ReportCard } from '@/features/pla-analytics/components/report-card';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { ReportLookContext } from '@/features/ux-kit/report-look';
import { applyParamChange, useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { RELIABILITY_LOOK } from '../components/reliability-look';
import { RankToggle } from '../reliability/rank-toggle';
import { CauseReportFilterFields } from './cause-report-filters';
import { causeReportHelp } from './cause-report-help';
import { causeCasesHref, causeReportQuery, filtersFromParams, noticeLinesOf, paramsFromFilters, SORT_LABELS, type CauseReportFilters } from './cause-report-model';
import { CauseReportTable } from './cause-report-table';

const CauseReportBars = lazy(() => import('./cause-report-bars').then((module) => ({ default: module.CauseReportBars })));

const PATH = '/reliability/causes';
const EMPTY_TEXT = 'No investigation in this selection names a cause code of the library yet.';
const SORT_OPTIONS = (Object.keys(SORT_LABELS) as RcaCauseReportSort[]).map((value) => ({ value, label: SORT_LABELS[value] }));

/**
 * The ranking's choices from the URL (cause kind, rank), the header unit (owner P03 D3, as Bad actors) and the request
 * they make; without money the ranking is by investigations only.
 */
function useCauseReportScreen() {
  const [params, setParams] = useLatestSearchParams();
  const { canViewMoney } = useCapabilities();
  const unitId = usePlantSelection().selection?.unit?.id ?? null;
  const filters = filtersFromParams(params);
  const effective = canViewMoney ? filters : { ...filters, sort: 'cases' as const };
  const query = useRcaCauseReport(causeReportQuery(effective, unitId));
  // only the keys this choice changes are laid onto the latest address, read from it (filter race)
  const change = (patch: Partial<CauseReportFilters>) =>
    setParams((latest) => {
      const base = filtersFromParams(latest);
      return applyParamChange(latest, new URLSearchParams(paramsFromFilters(base)), new URLSearchParams(paramsFromFilters({ ...base, ...patch })));
    }, { replace: true });
  return { filters: effective, withMoney: canViewMoney, query, report: query.data, change };
}

/** The page frame (owner 14 Dec 2026, as Bad actors): eyebrow "Reliability", the menu name as title, the choices top right; no band, no tab row. */
function CauseReportFrame({ actions, children }: { actions: ReactNode; children: ReactNode }) {
  return (
    <Page width="wide">
      <div className="space-y-4">
        <PageHeader eyebrow="Reliability" title={pageNameOf(PATH)} actions={actions} />
        {children}
      </div>
    </Page>
  );
}

/** The top causes as bars, then every ranked cause in the table; a bar and a row open the same investigations. */
function CauseReportBody({ items, sort, withMoney }: { items: RcaCauseReportItemView[]; sort: RcaCauseReportSort; withMoney: boolean }) {
  const navigate = useNavigate();
  return (
    <div data-testid="cause-report" data-sort={sort} className="space-y-3">
      <Suspense fallback={<Skeleton className="h-72 w-full" />}>
        <CauseReportBars items={items} sort={sort} onBar={(item) => navigate(causeCasesHref(item.causeCodeId))} />
      </Suspense>
      <CauseReportTable items={items} withMoney={withMoney} />
    </div>
  );
}

/**
 * `/reliability/causes` (item 1.1; page 22): catalogue causes ranked on the server by the investigations naming them,
 * every investigation to date, with the approved loss of those investigations in USD (money roles); a row or bar opens
 * the investigations naming the code. Choices live in the URL; order and figures are the server's.
 */
export function CauseReportPage() {
  const { filters, withMoney, query, report, change } = useCauseReportScreen();
  // one option is no choice: without money the ranking is by investigations and no toggle is drawn (ruling 22.2)
  const toggle = withMoney ? <RankToggle value={filters.sort} options={SORT_OPTIONS} onChange={(sort) => change({ sort })} /> : undefined;
  const help = report ? causeReportHelp({ view: report.view, basis: report.basis, withMoney }) : undefined;
  return (
    <CauseReportFrame actions={<CauseReportFilterFields filters={filters} onChange={change} />}>
      <ReportLookContext.Provider value={RELIABILITY_LOOK}>
        <ReportCard
          title="Top recurring causes"
          titleHidden
          help={help}
          basis={<span data-testid="cause-report-scope">Every investigation to date</span>}
          titleAside={<NoticesGlyph lines={noticeLinesOf(report?.items, withMoney)} testId="cause-report-notices" />}
          filters={toggle}
        >
          <DataState
            state={dataStateOf(query, { isEmpty: report !== undefined && report.items.length === 0 })}
            detail={report?.items.length === 0 ? EMPTY_TEXT : undefined}
            error={query.error}
            onRetry={() => void query.refetch()}
          >
            {report && <CauseReportBody items={report.items} sort={filters.sort} withMoney={withMoney} />}
          </DataState>
        </ReportCard>
      </ReportLookContext.Provider>
    </CauseReportFrame>
  );
}
