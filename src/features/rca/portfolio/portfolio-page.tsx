import { useMemo, useState } from 'react';
import { useRcaPortfolio } from '@/api/v2/queries/rca-portfolio';
import type { RcaPortfolioCauseKind } from '@/api/v2/types/rca-portfolio';
import { usePlantSelection } from '@/contexts/PlantSelectionContext';
import { pageNameOf } from '@/features/auth/navigation-items';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { usePlantDates } from '@/features/codes-admin/hooks/use-plant-dates';
import { BandSelect } from '@/features/pla-analytics/components/band-select';
import { ReportCard } from '@/features/pla-analytics/components/report-card';
import { Button } from '@/features/ux-kit/controls/button';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { REPORTING_CURRENCY } from '@/features/ux-kit/format/money-format';
import { presetBounds, useGlobalWindow, usePlantMonthClock } from '@/features/ux-kit/global-window';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { ReportLookContext } from '@/features/ux-kit/report-look';
import { applyParamChange, useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { useCalendarPreference } from '@/lib/dates';
import { RELIABILITY_LOOK } from '../components/reliability-look';
import { plantDaysText } from '../reliability/window-text';
import { portfolioHelp } from './portfolio-help';
import { paramsFromPortfolioFilters, PORTFOLIO_KIND_LABELS, portfolioFiltersFromParams, portfolioQuery, type PortfolioFilters } from './portfolio-model';
import { PortfolioTable } from './portfolio-table';

const PATH = '/reliability/portfolio';
const EMPTY_TEXT = 'No investigation was opened in this window.';
const KINDS = Object.keys(PORTFOLIO_KIND_LABELS) as RcaPortfolioCauseKind[];

type PortfolioQuery = ReturnType<typeof useRcaPortfolio>;

/**
 * The window the portfolio asks for (owner 14 Dec 2026: the header window is the only date control): the header's Custom
 * range, or its preset ending when the page opened (month presets whole plant months, minute-stable).
 */
function useHeaderWindow() {
  const [openedAt] = useState(() => Date.now());
  const { key, offset, custom } = useGlobalWindow();
  const clock = usePlantMonthClock();
  return useMemo(() => (custom ? { from: custom.from, to: custom.to } : presetBounds({ key, offset }, openedAt, clock)), [custom, key, offset, openedAt, clock]);
}

/** The page's choice from the URL (the cause kind), the header window and unit, and the paged request they make. */
function usePortfolioScreen() {
  const [params, setParams] = useLatestSearchParams();
  const { canViewMoney } = useCapabilities();
  const unitId = usePlantSelection().selection?.unit?.id ?? null;
  const dates = usePlantDates();
  const preference = useCalendarPreference();
  const headerWindow = useHeaderWindow();
  const filters = portfolioFiltersFromParams(params);
  const query = useRcaPortfolio(portfolioQuery(filters, headerWindow, unitId));
  const first = query.data?.pages[0];
  // only the keys this choice changes are laid onto the latest address, read from it (filter race)
  const change = (patch: Partial<PortfolioFilters>) =>
    setParams((latest) => {
      const base = portfolioFiltersFromParams(latest);
      return applyParamChange(latest, new URLSearchParams(paramsFromPortfolioFilters(base)), new URLSearchParams(paramsFromPortfolioFilters({ ...base, ...patch })));
    }, { replace: true });
  const windowText = first ? plantDaysText(first.window, { timeZone: dates.timezone, ...preference }) : undefined;
  return { filters, query, first, windowText, withMoney: canViewMoney, change };
}

/** "Show more causes": the next keyset page, a grey button at the card head's end (owner 14 Dec 2026). */
function ShowMore({ query }: { query: PortfolioQuery }) {
  if (!query.hasNextPage) return null;
  return (
    <Button variant="secondary" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()} data-testid="portfolio-more">
      {query.isFetchingNextPage ? 'Loading…' : 'Show more causes'}
    </Button>
  );
}

/** The UX03 state of the paged query around the server rows; an empty window keeps its own message. */
function PortfolioBody({ query, withMoney, kind }: { query: PortfolioQuery; withMoney: boolean; kind: RcaPortfolioCauseKind }) {
  const pages = query.data?.pages ?? [];
  const rows = pages.flatMap((page) => page.items);
  const empty = pages.length > 0 && rows.length === 0;
  return (
    <DataState state={dataStateOf(query, { isEmpty: empty })} detail={empty ? EMPTY_TEXT : undefined} error={query.error} onRetry={() => void query.refetch()}>
      {pages.length > 0 && (
        <div data-testid="portfolio">
          <PortfolioTable rows={rows} currency={REPORTING_CURRENCY} withMoney={withMoney} kind={kind} />
        </div>
      )}
    </DataState>
  );
}

/** The cause kind, top right in the header (owner 14 Dec 2026), named by its options; the label for screen readers. */
function KindChoice({ value, onChange }: { value: RcaPortfolioCauseKind; onChange: (kind: RcaPortfolioCauseKind) => void }) {
  return <BandSelect id="portfolio-kind" label="Group by" value={value} options={KINDS} labelOf={(kind) => PORTFOLIO_KIND_LABELS[kind]} onChange={onChange} widthClass="w-auto" />;
}

/**
 * `/reliability/portfolio` (item 2.1; page 23): which causes cost most, what is being done about them and whether it
 * worked — the server's rows per cause code (approved loss, actions, verdicts, claims, realised differences), keyset-paged.
 * Owner 15 Dec 2026 (as Bad actors): eyebrow "Reliability" + the menu name; the cause kind top right; the header window
 * and unit drive the request; no band, no tab row; one card with one "?". Money in USD (owner decision 9), left out for
 * roles without it.
 */
export function PortfolioPage() {
  const { filters, query, first, windowText, withMoney, change } = usePortfolioScreen();
  const help = first && windowText ? portfolioHelp({ note: first.note, view: first.view, basis: first.basis, windowText, kind: filters.causeKind, withMoney }) : undefined;
  return (
    <Page width="wide">
      <div className="space-y-4">
        <PageHeader eyebrow="Reliability" title={pageNameOf(PATH)} actions={<KindChoice value={filters.causeKind} onChange={(causeKind) => change({ causeKind })} />} />
        <ReportLookContext.Provider value={RELIABILITY_LOOK}>
          <ReportCard title="Loss, cause, action and outcome" titleHidden help={help} actions={<ShowMore query={query} />}>
            <PortfolioBody query={query} withMoney={withMoney} kind={filters.causeKind} />
          </ReportCard>
        </ReportLookContext.Provider>
      </div>
    </Page>
  );
}
