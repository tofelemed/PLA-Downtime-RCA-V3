import { useRcaPortfolio } from '@/api/v2/queries/rca-portfolio';
import type { RcaPortfolioCauseKind } from '@/api/v2/types/rca-portfolio';
import { Button } from '@/components/ui/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { applyParamChange, useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { usePlantDates } from '@/features/codes-admin/hooks/use-plant-dates';
import { ReportCard } from '@/features/pla-analytics/components/report-card';
import { REPORTING_CURRENCY } from '@/features/ux-kit/format/money-format';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { ReportLookContext } from '@/features/ux-kit/report-look';
import { useCalendarPreference } from '@/lib/dates';
import { RELIABILITY_LOOK } from '../components/reliability-look';
import { ReliabilityFootStrip } from '../reliability/reliability-foot-strip';
import { ReliabilityFrame } from '../reliability/reliability-frame';
import { plantDaysText } from '../reliability/window-text';
import { PortfolioBand } from './portfolio-band';
import { portfolioHelp } from './portfolio-help';
import { openedWindowText, paramsFromPortfolioFilters, portfolioFiltersFromParams, portfolioQuery, type PortfolioFilters } from './portfolio-model';
import { PortfolioTable } from './portfolio-table';

const EMPTY_TEXT = 'No investigation was opened in this window.';

type PortfolioQuery = ReturnType<typeof useRcaPortfolio>;

interface PortfolioBodyProps {
  query: PortfolioQuery;
  withMoney: boolean;
  currency: string;
  kind: RcaPortfolioCauseKind;
}

/** The UX03 state of the paged query around the server rows and "Show more causes" (ruling 23.11); an empty window keeps its own message. */
function PortfolioBody({ query, withMoney, currency, kind }: PortfolioBodyProps) {
  const pages = query.data?.pages ?? [];
  const rows = pages.flatMap((page) => page.items);
  const empty = pages.length > 0 && rows.length === 0;
  return (
    <DataState state={dataStateOf(query, { isEmpty: empty })} detail={empty ? EMPTY_TEXT : undefined} error={query.error} onRetry={() => void query.refetch()}>
      {pages.length > 0 && (
        <div className="space-y-2" data-testid="portfolio">
          <PortfolioTable rows={rows} currency={currency} withMoney={withMoney} kind={kind} />
          {query.hasNextPage && (
            <Button variant="outline" size="sm" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()} data-testid="portfolio-more">
              {query.isFetchingNextPage ? 'Loading…' : 'Show more causes'}
            </Button>
          )}
        </div>
      )}
    </DataState>
  );
}

/** The portfolio's choices from the URL, its paged request (a minute-stable rolling window) and the window it covers. */
function usePortfolioScreen() {
  const [params, setParams] = useLatestSearchParams();
  const { canViewMoney } = useCapabilities();
  const dates = usePlantDates();
  const preference = useCalendarPreference();
  const filters = portfolioFiltersFromParams(params);
  const query = useRcaPortfolio(portfolioQuery(filters));
  const first = query.data?.pages[0];
  const opts = { timeZone: dates.timezone, ...preference };
  // only the keys this choice changes are laid onto the latest address, read from it (filter race)
  const change = (patch: Partial<PortfolioFilters>) =>
    setParams(
      (latest) => {
        const base = portfolioFiltersFromParams(latest);
        return applyParamChange(latest, new URLSearchParams(paramsFromPortfolioFilters(base)), new URLSearchParams(paramsFromPortfolioFilters({ ...base, ...patch })));
      },
      { replace: true },
    );
  return { filters, query, first, withMoney: canViewMoney, currency: REPORTING_CURRENCY, opts, change };
}

/**
 * `/reliability/portfolio` (item 2.1; page 23): which causes cost most, what is being done about them and whether it
 * worked — the server's rows per cause code (approved loss, actions, verdicts, claims, realised differences),
 * keyset-paged ("Show more causes"). In the Asset reliability frame: one band line (Units, window opened, cause kind),
 * one card with one help and no count, the window in force in the foot strip (last tab: no Next). Choices live in the
 * URL; money is in USD (owner decision 9) and is left out for roles without it.
 */
export function PortfolioPage() {
  const { filters, query, first, withMoney, currency, opts, change } = usePortfolioScreen();
  const help = first
    ? portfolioHelp({ note: first.note, view: first.view, basis: first.basis, windowText: plantDaysText(first.window, opts), kind: filters.causeKind, withMoney })
    : undefined;
  return (
    <ReliabilityFrame title="Cause portfolio" foot={<ReliabilityFootStrip scope={first ? openedWindowText(first.window, opts) : undefined} />}>
      <PortfolioBand filters={filters} onChange={change} />
      <ReportLookContext.Provider value={RELIABILITY_LOOK}>
        <ReportCard title="Loss, cause, action and outcome" titleHidden help={help}>
          <PortfolioBody query={query} withMoney={withMoney} currency={currency} kind={filters.causeKind} />
        </ReportCard>
      </ReportLookContext.Provider>
    </ReliabilityFrame>
  );
}
