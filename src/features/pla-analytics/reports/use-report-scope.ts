import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePlantClock } from '@/api/v2/queries/plant-clock';
import type { PlantDay } from '@/api/v2/types/plant-clock';
import { useGlobalWindow, windowEnd, windowPresetOf } from '@/features/ux-kit/global-window';
import { applyParamChange, useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { useProductionDayParams } from '@/features/ux-kit/use-url-plant-days';
import { parseScope, scopeToParams, type AnalyticsScope } from '../model/analytics-scope';
import { headerWindowBounds, isCustomRange, withoutCustomRange } from './report-window';

export interface ReportScopeState {
  scope: AnalyticsScope;
  /** merges a change into the URL; a change with dates starts a page range */
  change: (patch: Partial<AnalyticsScope>) => void;
  /** the page's own range is in force (the header window does not apply here) */
  custom: boolean;
  /** drops the page range: the header window applies again */
  clearCustom: () => void;
}

const paramsOf = (scope: AnalyticsScope, withRange: boolean, approvedByDefault: boolean) => {
  const params = scopeToParams(scope, { approvedByDefault });
  return withRange ? params : withoutCustomRange(params);
};

/** A header change (preset or ‹ ›) drops any page range and any copy of an older header window in the URL. */
function useHeaderChangeDropsRange(headerKey: string, setParams: ReturnType<typeof useLatestSearchParams>[1]) {
  const previous = useRef(headerKey);
  useEffect(() => {
    if (previous.current === headerKey) return;
    previous.current = headerKey;
    setParams((latest) => (latest.has('from') || latest.has('to') || latest.has('window') ? withoutCustomRange(latest) : latest), { replace: true });
  }, [headerKey, setParams]);
}

/**
 * The Reports and PLA scope (owner P01 D2, 13 Dec 2026): the header window (Reports: whole production days, `days`;
 * PLA: rolling, no `days`, drafts by default with `approvedByDefault` false), unless the page's own
 * range is in the URL (dates no header preset names), which overrides it on this page. Units, revision and the other
 * filters stay in the URL as before; the header window itself is never written to the URL.
 */
export function useReportScope(days: readonly PlantDay[] | undefined, approvedByDefault = true): ReportScopeState {
  const [params, setParams] = useLatestSearchParams();
  const [openedAt] = useState(() => Date.now());
  const { key, offset } = useGlobalWindow();
  const timeZone = usePlantClock().clock?.timeZone;
  const header = useMemo(
    () => ({ ...headerWindowBounds(key, windowEnd(key, offset, openedAt), days), windowLabel: windowPresetOf(key).label }),
    [key, offset, openedAt, days],
  );
  const options = useMemo(() => ({ approvedByDefault, productionDays: days, timeZone }), [approvedByDefault, days, timeZone]);
  const read = useCallback(
    (source: URLSearchParams): AnalyticsScope => {
      const parsed = parseScope(source, openedAt, options);
      return isCustomRange(source) ? parsed : { ...parsed, ...header };
    },
    [openedAt, options, header],
  );
  const dayParams = useProductionDayParams(params);
  const scope = useMemo(() => read(dayParams), [read, dayParams]);
  useHeaderChangeDropsRange(`${key}:${offset}`, setParams);
  const change = useCallback(
    (patch: Partial<AnalyticsScope>) =>
      setParams((latest) => {
        const wasCustom = isCustomRange(latest);
        const base = read(latest);
        return applyParamChange(latest, paramsOf(base, wasCustom, approvedByDefault), paramsOf({ ...base, ...patch }, wasCustom || 'from' in patch, approvedByDefault));
      }),
    [setParams, read, approvedByDefault],
  );
  const clearCustom = useCallback(() => setParams((latest) => withoutCustomRange(latest)), [setParams]);
  return { scope, change, custom: isCustomRange(params), clearCustom };
}
