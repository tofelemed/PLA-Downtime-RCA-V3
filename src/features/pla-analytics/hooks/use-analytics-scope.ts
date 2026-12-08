import { useCallback, useEffect, useMemo, useState } from 'react';
import { usePlantClock } from '@/api/v2/queries/plant-clock';
import { applyParamChange, useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { useProductionDayParams } from '@/features/ux-kit/use-url-plant-days';
import { parseScope, SCOPE_PARAMS, scopeToParams, type AnalyticsScope, type ScopeDefaults } from '../model/analytics-scope';

export interface AnalyticsScopeState {
  scope: AnalyticsScope;
  /** merges a change into the URL (shareable, one history entry per change) */
  change: (patch: Partial<AnalyticsScope>) => void;
}

/** The scope's parameters plus every other parameter of the page (e.g. `?view=` of Reports). */
function withOthers(scope: AnalyticsScope, current: URLSearchParams, defaults: ScopeDefaults): URLSearchParams {
  const next = scopeToParams(scope, defaults);
  current.forEach((value, key) => {
    if (!SCOPE_PARAMS.has(key)) next.set(key, value);
  });
  return next;
}

/** The page's defaults; `pending`: the header selection is still loading, so the default window waits for its unit. */
export type AnalyticsScopeDefaults = ScopeDefaults & { pending?: boolean };

/**
 * The analytics scope in the URL (plan 3.6 step 1). The default window is anchored to the instant the
 * page was opened and written to the URL once, so a reload or a shared link shows the same window.
 * `defaults.approvedByDefault`: the Reports page shows approved figures first (SME R12); `defaults.productionDays`:
 * its rolling windows are whole production days; `defaults.startUnitIds`: a fresh arrival starts from the header's
 * unit and writes it with the window (owner D16, 0.4), after which the band is the authority.
 */
export function useAnalyticsScope(defaults: AnalyticsScopeDefaults = {}): AnalyticsScopeState {
  const [params, setParams] = useLatestSearchParams();
  const [openedAt] = useState(() => Date.now());
  const approvedByDefault = defaults.approvedByDefault ?? false;
  const productionDays = defaults.productionDays;
  const timeZone = usePlantClock().clock?.timeZone;
  const startUnits = defaults.startUnitIds?.join(',') ?? '';
  // date-only bounds read as whole production days, cut by the server (1.9 review fix 11)
  const days = useProductionDayParams(params);
  const options = useMemo(
    () => ({ approvedByDefault, productionDays, timeZone, startUnitIds: startUnits ? startUnits.split(',') : undefined }),
    [approvedByDefault, productionDays, timeZone, startUnits],
  );
  const scope = useMemo(() => parseScope(days, openedAt, options), [days, openedAt, options]);

  useEffect(() => {
    if (defaults.pending) return;
    if (!params.get('from') || !params.get('to')) setParams((current) => withOthers(scope, current, { approvedByDefault }), { replace: true });
  }, [params, scope, setParams, approvedByDefault, defaults.pending]);

  const change = useCallback(
    // only what this change sets is laid onto the latest address (filter race); built from the latest address itself, so a reset this change makes is not skipped while an earlier write is on its way
    (patch: Partial<AnalyticsScope>) =>
      setParams((latest) => {
        const base = parseScope(latest, openedAt, options);
        return applyParamChange(latest, scopeToParams(base, { approvedByDefault }), scopeToParams({ ...base, ...patch }, { approvedByDefault }));
      }),
    [setParams, openedAt, options, approvedByDefault],
  );
  return { scope, change };
}
