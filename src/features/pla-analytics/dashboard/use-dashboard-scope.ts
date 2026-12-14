import { useMemo } from 'react';
import { MINUTE_MS } from '@/api/v2/queries/time-window';
import { usePlantSelection } from '@/contexts/PlantSelectionContext';
import { useWindowClock } from '@/features/event-hub/hooks/use-window-clock';
import { customRangeText, useGlobalWindow, usePlantMonthClock, windowEnd, windowPresetOf } from '@/features/ux-kit/global-window';
import { useCalendarPreference } from '@/lib/dates';
import type { AnalyticsScope } from '../model/analytics-scope';
import { customDashboardScope, dashboardScope, type DashboardNode, type DashboardPresetKey } from '../model/dashboard-scope';

export interface DashboardScopeState {
  key: DashboardPresetKey;
  /** the window in words: the preset's label, or the picked days of the header's custom range */
  label: string;
  scope: AnalyticsScope;
  node: DashboardNode;
  /** an organisation is chosen without a plant: there is no plant to show */
  orgOnly: boolean;
}

/**
 * The dashboard's window — the header's (owner P01 D2: one window for the app, a shared link's `?window=` adopted by
 * the header): its custom range (round 3), else its rolling preset — and hierarchy node (the plant selection), as one
 * analytics scope. The rolling window is re-resolved every minute (its bounds are minute-stable), so an open page moves on.
 */
export function useDashboardScope(): DashboardScopeState {
  const [now] = useWindowClock(true, MINUTE_MS);
  const { key, offset, custom } = useGlobalWindow();
  const pref = useCalendarPreference();
  const { selection } = usePlantSelection();
  const unitId = selection?.unit?.id;
  const assetId = selection?.asset?.id;
  const node = useMemo<DashboardNode>(() => ({ ...(unitId ? { unitId } : {}), ...(assetId ? { assetId } : {}) }), [unitId, assetId]);
  const clock = usePlantMonthClock();
  const scope = useMemo(() => (custom ? customDashboardScope(custom, node) : dashboardScope(key, node, windowEnd(key, offset, now), clock)), [custom, key, offset, node, now, clock]);
  const label = custom ? customRangeText(custom, pref) : windowPresetOf(key).label;
  return { key, label, scope, node, orgOnly: Boolean(selection?.organization) && !selection?.tenant };
}
