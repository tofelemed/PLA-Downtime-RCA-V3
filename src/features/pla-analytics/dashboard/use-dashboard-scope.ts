import { useMemo } from 'react';
import { MINUTE_MS } from '@/api/v2/queries/time-window';
import { usePlantSelection } from '@/contexts/PlantSelectionContext';
import { useWindowClock } from '@/features/event-hub/hooks/use-window-clock';
import { useGlobalWindow, windowEnd } from '@/features/ux-kit/global-window';
import type { AnalyticsScope } from '../model/analytics-scope';
import { dashboardScope, type DashboardNode, type DashboardPresetKey } from '../model/dashboard-scope';

export interface DashboardScopeState {
  key: DashboardPresetKey;
  scope: AnalyticsScope;
  node: DashboardNode;
  /** an organisation is chosen without a plant: there is no plant to show */
  orgOnly: boolean;
}

/**
 * The dashboard's window — the header's (owner P01 D2: one window for the app, a shared link's `?window=` adopted by
 * the header) — and hierarchy node (the plant selection), as one analytics scope. The rolling window is re-resolved
 * every minute (its bounds are minute-stable), so an open page moves on; ‹ in the header ends it whole windows earlier.
 */
export function useDashboardScope(): DashboardScopeState {
  const [now] = useWindowClock(true, MINUTE_MS);
  const { key, offset } = useGlobalWindow();
  const { selection } = usePlantSelection();
  const unitId = selection?.unit?.id;
  const assetId = selection?.asset?.id;
  const node = useMemo<DashboardNode>(() => ({ ...(unitId ? { unitId } : {}), ...(assetId ? { assetId } : {}) }), [unitId, assetId]);
  const scope = useMemo(() => dashboardScope(key, node, windowEnd(key, offset, now)), [key, offset, node, now]);
  return { key, scope, node, orgOnly: Boolean(selection?.organization) && !selection?.tenant };
}
