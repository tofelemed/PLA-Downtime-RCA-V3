import { useMemo } from 'react';
import { useLossStatement, type LossStatementPage } from '@/api/v2/queries/loss-statement';
import type { LossStatementRowView } from '@/api/v2/types/loss-statement';
import { usePlantClockDay } from '@/features/ux-kit/use-plant-clock-day';
import type { AnalyticsScope } from '../model/analytics-scope';
import { recentDayRows, recentTailQuery } from '../model/statement-recent-days';

export interface RecentDays {
  rows: LossStatementRowView[];
  loading: boolean;
  error: unknown;
  retry: () => void;
}

/**
 * The rows of the window's latest production days (owner 13 Dec 2026, round 2). The page's own request holds them when
 * its first page is the whole window; a longer window (rows oldest first, keyset pages) asks once more for its last
 * four plant days only. Today's production day is the server's.
 */
export function useRecentDays(scope: AnalyticsScope, first: LossStatementPage, pageRows: LossStatementRowView[], timeZone: string | undefined): RecentDays {
  const today = usePlantClockDay().today;
  const needsTail = Boolean(first.data.nextCursor);
  const tail = useLossStatement(needsTail ? recentTailQuery(scope) : null, timeZone);
  const tailRows = useMemo(() => (tail.data?.pages ?? []).flatMap((page) => page.data.items), [tail.data]);
  const source = needsTail ? tailRows : pageRows;
  const rows = useMemo(() => recentDayRows(source, today), [source, today]);
  return { rows, loading: needsTail && tail.isLoading, error: needsTail ? tail.error : null, retry: () => void tail.refetch() };
}
