import { useCallback, useMemo } from 'react';
import type { QueryParams } from '@/api/v2/request-url';
import type { PeriodSummaryView } from '@/api/v2/types/period-overview';
import { flattenPages, useV2InfiniteList } from '@/api/v2/queries/use-v2-list';
import { useCalendarPreference } from '@/lib/dates';
import type { PlanWindow } from '../model/period-neighbours';
import { planDateBounds } from '../model/period-grid-params';
import { planCrossesYear } from '../model/plan-facts';
import { periodRowLabel } from '../model/period-row-label';

/** The plan's unit and window: the periods the selector lists. */
export interface PeriodOptionsScope extends PlanWindow {
  unitId: string;
}

const NONE: PeriodOptionsScope = { unitId: '', from: '', to: '' };

/**
 * The period selector's list (page 10 ruling 2): the unit's periods overlapping the plan window, newest first in the
 * server's order (`sort=-utcStart`), 50 a page; `loadAll` fetches the rest when the list is opened. Labels are the
 * grid's ("29 Oct · Day"), with the year when the plan crosses one. Nothing is read while the plan is unknown.
 */
export function usePeriodOptions(scope: PeriodOptionsScope | null, timezone: string) {
  const pref = useCalendarPreference();
  const q = scope ?? NONE;
  const query = useV2InfiniteList<PeriodSummaryView>({
    resource: 'period-accounting',
    path: '/period-summaries',
    query: { unitIds: [q.unitId], from: q.from, to: q.to, sort: '-utcStart', limit: 50 } as unknown as QueryParams,
    key: { scope: { unitIds: [q.unitId] }, window: { from: q.from, to: q.to }, filters: { kind: 'period-options', sort: '-utcStart' } },
    enabled: scope !== null,
  });
  const { data, fetchNextPage, hasNextPage } = query;
  const rows = useMemo(() => flattenPages(data?.pages), [data]);
  const withYear = scope ? planCrossesYear(planDateBounds(scope, timezone), pref.calendar) : false;
  const labelOf = useCallback((row: Pick<PeriodSummaryView, 'localDate' | 'shiftName' | 'isDayGrain'>) => periodRowLabel(row, row.isDayGrain, pref, withYear), [pref, withYear]);
  const options = useMemo(() => rows.map((row) => ({ value: row.periodId, label: labelOf(row) })), [rows, labelOf]);
  const loadAll = useCallback(async () => {
    let more = Boolean(hasNextPage);
    while (more) {
      const result = await fetchNextPage();
      more = !result.isError && result.hasNextPage;
    }
  }, [fetchNextPage, hasNextPage]);
  return { rows, options, loadAll, labelOf };
}
