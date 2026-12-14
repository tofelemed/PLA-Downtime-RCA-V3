import { useCallback, useEffect, useMemo, useRef } from 'react';
import { usePlantClock } from '@/api/v2/queries/plant-clock';
import { useWindowClock } from '@/features/event-hub/hooks/use-window-clock';
import { useGlobalWindow, usePlantMonthClock, windowSignature } from '@/features/ux-kit/global-window';
import { applyParamChange, useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { useProductionDayParams } from '@/features/ux-kit/use-url-plant-days';
import { hasPageWindow, headerWindowOf, withoutPageWindow } from '../model/downtime-header-window';
import { hasAbsoluteWindow, parseFilters, toSearchParams, type DowntimeFilters } from '../model/downtime-filters';
import { DRILL_PARAM } from '../model/reason-drill';

export interface DowntimeFiltersState {
  filters: DowntimeFilters;
  /** merges a change into the URL (shareable); reason drill resets unless the change sets it */
  change: (patch: Partial<DowntimeFilters>) => void;
  /** drops a link's dates so the header window applies again; null while the header window is in force */
  clearDates: (() => void) | null;
}

type SetParams = ReturnType<typeof useLatestSearchParams>[1];

const DRILL_KEEPING: ReadonlyArray<keyof DowntimeFilters> = ['metric', 'trendBy', 'reasonPath'];

/** A header change (preset or custom range) drops the page's own window, as on the Event Hub and Reports. */
function useHeaderChangeDropsPageWindow(signature: string, setParams: SetParams) {
  const previous = useRef(signature);
  useEffect(() => {
    if (previous.current === signature) return;
    previous.current = signature;
    setParams((latest) => (hasPageWindow(latest) ? withoutPageWindow(latest) : latest), { replace: true });
  }, [signature, setParams]);
}

/** The filters of an address: its own window when it names one, else the header's. */
function useReadFilters(now: number) {
  const { key, offset, custom } = useGlobalWindow();
  const timeZone = usePlantClock().clock?.timeZone;
  const monthClock = usePlantMonthClock();
  const header = useMemo(() => headerWindowOf({ key, offset, custom }, now, monthClock), [key, offset, custom, now, monthClock]);
  const read = useCallback(
    (source: URLSearchParams, own: boolean): DowntimeFilters => {
      const parsed = parseFilters(source, now, timeZone);
      return own ? parsed : { ...parsed, ...header };
    },
    [now, timeZone, header],
  );
  return { read, signature: windowSignature({ key, offset, custom }) };
}

/**
 * Filters of the Downtime Analysis pages in the URL search params (plan 3.3 step 1) under the header's window (owner
 * P01 D2; round 3: a preset or a custom range), unless the URL names the page's own window (a drill link's dates, an
 * older `90d`), which overrides it here. A rolling window is resolved from a clock that moves on while the page is open
 * (A-5); the header's window is never written to the URL.
 */
export function useDowntimeFilters(): DowntimeFiltersState {
  const [params, setParams] = useLatestSearchParams();
  const [now, refreshWindow] = useWindowClock(!hasAbsoluteWindow(params));
  const { read, signature } = useReadFilters(now);
  // date-only bounds read as whole production days, cut by the server (1.9 review fix 11)
  const days = useProductionDayParams(params);
  const pageWindow = hasPageWindow(params);
  const filters = useMemo(() => read(days, pageWindow), [read, days, pageWindow]);
  useHeaderChangeDropsPageWindow(signature, setParams);

  const change = useCallback(
    (patch: Partial<DowntimeFilters>) => {
      const keepsDrill = Object.keys(patch).every((key) => DRILL_KEEPING.includes(key as keyof DowntimeFilters));
      const reset: Partial<DowntimeFilters> = keepsDrill ? {} : { reasonPath: [] };
      if (patch.relativeWindow && patch.relativeWindow !== filters.relativeWindow) refreshWindow();
      // only what this change sets is laid onto the latest address (filter race); built from the latest address itself, so a reset this change makes is not skipped while an earlier write is on its way
      setParams((latest) => {
        const base = read(latest, hasPageWindow(latest));
        const updated = applyParamChange(latest, toSearchParams(base), toSearchParams({ ...base, ...reset, ...patch }));
        updated.delete(DRILL_PARAM);
        return updated;
      });
    },
    [filters.relativeWindow, setParams, refreshWindow, read],
  );
  const clear = useCallback(() => setParams((latest) => withoutPageWindow(latest)), [setParams]);
  return { filters, change, clearDates: pageWindow ? clear : null };
}
