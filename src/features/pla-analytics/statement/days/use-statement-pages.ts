import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLossStatement, type LossStatementPage } from '@/api/v2/queries/loss-statement';
import type { LossStatementRowView } from '@/api/v2/types/loss-statement';
import { DEFAULT_PAGE_SIZE, PAGE_SIZE_OPTIONS, rangeOf, stableKeyOf, useResettableIndex, type DataTableStatus, type PagerModel } from '@/features/ux-kit/data-table';
import type { AnalyticsScope } from '../../model/analytics-scope';
import { statementQuery } from '../../model/statement-page';

type Report = ReturnType<typeof useLossStatement>;
type SetIndex = (update: (index: number) => number) => void;

const countRows = (pages: readonly LossStatementPage[]) => pages.reduce((sum, page) => sum + page.data.items.length, 0);

/** "Next" stays on cached pages and asks for the following keyset page only at the end (as `usePagedQuery`). */
function useNextPage(report: Report, pageIndex: number, identity: string, setIndex: SetIndex) {
  const identityRef = useRef(identity);
  useEffect(() => {
    identityRef.current = identity;
  }, [identity]);
  const loaded = report.data?.pages.length ?? 0;
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = report;
  return useCallback(() => {
    const from = pageIndex;
    if (from < loaded - 1) return setIndex(() => from + 1);
    if (!hasNextPage || isFetchingNextPage) return;
    const startedFor = identityRef.current;
    void fetchNextPage().then((result) => {
      if (identityRef.current !== startedFor || (result.data?.pages.length ?? 0) <= from + 1) return;
      setIndex((index) => (index === from ? from + 1 : index));
    });
  }, [pageIndex, loaded, hasNextPage, isFetchingNextPage, fetchNextPage, setIndex]);
}

interface PagerInput {
  report: Report;
  pages: readonly LossStatementPage[];
  pageIndex: number;
  pageSize: number;
  setPageSize: (size: number) => void;
  setIndex: SetIndex;
  next: () => void;
}

function pagerOf({ report, pages, pageIndex, pageSize, setPageSize, setIndex, next }: PagerInput): PagerModel {
  const loaded = pages.length;
  const complete = report.data !== undefined && !report.hasNextPage;
  return {
    pageIndex,
    pageSize,
    pageSizeOptions: PAGE_SIZE_OPTIONS,
    setPageSize,
    canPrevious: pageIndex > 0,
    canNext: pageIndex < loaded - 1 || report.hasNextPage,
    previous: () => setIndex((index) => index - 1),
    next,
    first: () => setIndex(() => 0),
    goTo: (target) => setIndex(() => Math.min(Math.max(0, loaded - 1), target)),
    pageCount: complete ? Math.max(1, loaded) : null,
    totalCount: complete ? countRows(pages) : null,
    ...rangeOf(countRows(pages.slice(0, pageIndex)), pages[pageIndex]?.data.items.length ?? 0),
    isFetchingPage: report.isFetchingNextPage,
    mode: 'pages',
  };
}

export interface StatementPages {
  /** the window's first answer (counts, notes, units of measure); null while it loads */
  first: LossStatementPage | null;
  rows: LossStatementRowView[];
  pager: PagerModel;
  status: DataTableStatus;
}

/**
 * The statement's periods as pages of the shared pager (owner 13 Dec 2026, round 2): one pager page = one keyset page of
 * the server (`limit` = rows per page), Next past the last cached page asks for the next cursor, Previous reads the
 * cache; back to page 1 when the scope or the page size changes. The count shows once the last page is in.
 */
export function useStatementPages(scope: AnalyticsScope, timeZone: string | undefined): StatementPages {
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const query = { ...statementQuery(scope), limit: pageSize };
  const report = useLossStatement(query, timeZone);
  const identity = stableKeyOf(query);
  const [pageIndex, setIndex] = useResettableIndex(identity);
  const next = useNextPage(report, pageIndex, identity, setIndex);
  const pages = useMemo(() => report.data?.pages ?? [], [report.data]);
  const status: DataTableStatus = {
    isLoading: report.isLoading,
    isError: report.isError,
    error: report.error,
    onRetry: () => void report.refetch(),
    isRefreshing: (report.isFetching && !report.isLoading && !report.isFetchingNextPage) || report.isPlaceholderData,
  };
  return {
    first: pages[0] ?? null,
    rows: pages[pageIndex]?.data.items ?? [],
    pager: pagerOf({ report, pages, pageIndex, pageSize, setPageSize, setIndex, next }),
    status,
  };
}
