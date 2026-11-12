import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { PlanWindow } from '../model/period-neighbours';
import { gridWindow, parseGridParams, planDateBounds, withGridParam, type GridParamKey } from '../model/period-grid-params';

/**
 * The period grid's filters from the URL (`state`, `residual`, `view`, `date`): the band's filters and the grid read
 * the same address (page 9 ruling 8). `window` is the server window ("Go to date" starts it at that plant date),
 * `bounds` the plan's inclusive plant dates, `gridSearch` the address's query handed to the period page (ruling 19).
 */
export function usePeriodGridParams(plan: PlanWindow, timezone: string) {
  const [search, setSearch] = useSearchParams();
  const params = parseGridParams(search);
  const onParam = useCallback((key: GridParamKey, value: string) => setSearch((current) => withGridParam(current, key, value), { replace: true }), [setSearch]);
  const query = search.toString();
  return {
    params,
    onParam,
    window: gridWindow(plan, params.date, timezone),
    bounds: planDateBounds(plan, timezone),
    gridSearch: query ? `?${query}` : '',
  };
}
