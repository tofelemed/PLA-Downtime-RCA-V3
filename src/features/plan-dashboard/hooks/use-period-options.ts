import { useCallback, useMemo } from 'react';
import type { QueryParams } from '@/api/v2/request-url';
import type { PeriodSummaryView } from '@/api/v2/types/period-overview';
import { flattenPages, useV2InfiniteList } from '@/api/v2/queries/use-v2-list';
import { useCalendarPreference } from '@/lib/dates';
import type { ListWindow, PlanWindow } from '../model/period-neighbours';
import { planDateBounds } from '../model/period-grid-params';
import { planCrossesYear } from '../model/plan-facts';
import { periodRowLabel } from '../model/period-row-label';

/** The plan's unit and window: the periods the selector lists. */
export interface PeriodOptionsScope extends PlanWindow {
  unitId: string;
}

/** The list's unit and window: the plan's, or no bound while the shown period lies outside it (owner 10.10). */
export type PeriodListScope = { unitId: string } & ListWindow;

const NONE: PeriodListScope = { unitId: '', from: null, to: null };

/** The year on the labels: when the plan crosses one, or — with no plan bound — when the listed rows do. */
function crossesYear(scope: PeriodListScope | null, rows: readonly PeriodSummaryView[], timezone: string, pref: ReturnType<typeof useCalendarPreference>): boolean {
  if (!scope) return false;
  if (scope.from !== null && scope.to !== null) return planCrossesYear(planDateBounds({ from: scope.from, to: scope.to }, timezone), pref.calendar);
  return rows.length > 1 && planCrossesYear({ min: rows[rows.length - 1].localDate, max: rows[0].localDate }, pref.calendar);
}

/**
 * The period selector's list (page 10 ruling 2): the unit's periods overlapping the plan window — or all of the unit's
 * periods while the shown one lies outside it (owner 10.10) — newest first in the server's order (`sort=-utcStart`), 50
 * a page; `loadAll` fetches the rest when the list is opened. Labels are the grid's ("29 Oct · Day"), with the year when
 * the list crosses one. Nothing is read while the plan is unknown.
 */
export function usePeriodOptions(scope: PeriodListScope | null, timezone: string) {
  const pref = useCalendarPreference();
  const q = scope ?? NONE;
  const bounds = { ...(q.from !== null ? { from: q.from } : {}), ...(q.to !== null ? { to: q.to } : {}) };
  const query = useV2InfiniteList<PeriodSummaryView>({
    resource: 'period-accounting',
    path: '/period-summaries',
    query: { unitIds: [q.unitId], ...bounds, sort: '-utcStart', limit: 50 } as unknown as QueryParams,
    key: { scope: { unitIds: [q.unitId] }, window: bounds, filters: { kind: 'period-options', sort: '-utcStart' } },
    enabled: scope !== null,
  });
  const { data, fetchNextPage, hasNextPage } = query;
  const rows = useMemo(() => flattenPages(data?.pages), [data]);
  const withYear = crossesYear(scope, rows, timezone, pref);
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
