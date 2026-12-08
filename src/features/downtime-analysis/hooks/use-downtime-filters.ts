import { useCallback, useEffect, useMemo } from 'react';
import { usePlantClock } from '@/api/v2/queries/plant-clock';
import { useWindowClock } from '@/features/event-hub/hooks/use-window-clock';
import { applyParamChange, useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { useProductionDayParams } from '@/features/ux-kit/use-url-plant-days';
import { hasAbsoluteWindow, hasWindowParams, parseFilters, toSearchParams, type DowntimeFilters } from '../model/downtime-filters';
import { DRILL_PARAM } from '../model/reason-drill';

export interface DowntimeFiltersState {
  filters: DowntimeFilters;
  /** merges a change into the URL (shareable); reason drill resets unless the change sets it */
  change: (patch: Partial<DowntimeFilters>) => void;
}

const FILTER_KEYS = new Set(['from', 'to', 'window', 'units', 'class', 'micro', 'approved', 'metric', 'trend', 'reasons', 'products', 'shifts', 'crews']);
/** Other params (analysis mode, …) are kept; `dropped` ones (the listed Pareto bar) are cleared by a filter change. */
const withOthers = (filters: DowntimeFilters, current: URLSearchParams, dropped: readonly string[] = []) => {
  const next = toSearchParams(filters);
  current.forEach((value, key) => { if (!FILTER_KEYS.has(key) && !dropped.includes(key)) next.set(key, value); });
  return next;
};

const DRILL_KEEPING: ReadonlyArray<keyof DowntimeFilters> = ['metric', 'trendBy', 'reasonPath'];

/**
 * Filters of the Downtime Analysis page in the URL search params (plan 3.3 step 1). A rolling window is
 * kept as its key (`window=7d`) and resolved from a clock that moves on while the page is open (A-5);
 * chosen dates stay explicit bounds. A missing window is written once as the default key.
 */
export function useDowntimeFilters(): DowntimeFiltersState {
  const [params, setParams] = useLatestSearchParams();
  const [now, refreshWindow] = useWindowClock(!hasAbsoluteWindow(params));
  const timeZone = usePlantClock().clock?.timeZone;
  // date-only bounds read as whole production days, cut by the server (1.9 review fix 11)
  const days = useProductionDayParams(params);
  const filters = useMemo(() => parseFilters(days, now, timeZone), [days, now, timeZone]);

  useEffect(() => {
    if (!hasWindowParams(params)) setParams((current) => withOthers(filters, current), { replace: true });
  }, [params, filters, setParams]);

  const change = useCallback(
    (patch: Partial<DowntimeFilters>) => {
      const keepsDrill = Object.keys(patch).every((key) => DRILL_KEEPING.includes(key as keyof DowntimeFilters));
      const reset: Partial<DowntimeFilters> = keepsDrill ? {} : { reasonPath: [] };
      if (patch.relativeWindow && patch.relativeWindow !== filters.relativeWindow) refreshWindow();
      // only what this change sets is laid onto the latest address (filter race); built from the latest address itself, so a reset this change makes is not skipped while an earlier write is on its way
      setParams((latest) => {
        const base = parseFilters(latest, now, timeZone);
        const updated = applyParamChange(latest, toSearchParams(base), toSearchParams({ ...base, ...reset, ...patch }));
        updated.delete(DRILL_PARAM);
        return updated;
      });
    },
    [filters.relativeWindow, setParams, refreshWindow, now, timeZone],
  );

  return { filters, change };
}
