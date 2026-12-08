import { useCallback } from 'react';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { usePlantDaysWindow } from '@/features/ux-kit/use-plant-days-window';
import type { PlanWindow } from '../model/period-neighbours';
import { gridWindow, parseGridParams, planDateBounds, withGridParam, type GridParamKey } from '../model/period-grid-params';

/**
 * The period grid's filters from the URL (`state`, `residual`, `view`, `date`): the band's filters and the grid read
 * the same address (page 9 ruling 8). `window` is the server window ("Go to date" starts it at the server's start of
 * that production day, the plan window until it answers),
 * `bounds` the plan's inclusive plant dates, `gridSearch` the address's query handed to the period page (ruling 19).
 */
export function usePeriodGridParams(plan: PlanWindow, timezone: string) {
  const [search, setSearch] = useLatestSearchParams();
  const params = parseGridParams(search);
  const onParam = useCallback((key: GridParamKey, value: string) => setSearch((current) => withGridParam(current, key, value), { replace: true }), [setSearch]);
  const query = search.toString();
  const goTo = usePlantDaysWindow(params.date ? { start: params.date, end: params.date } : null);
  return {
    params,
    onParam,
    window: gridWindow(plan, goTo?.from ?? null),
    bounds: planDateBounds(plan, timezone),
    gridSearch: query ? `?${query}` : '',
  };
}
