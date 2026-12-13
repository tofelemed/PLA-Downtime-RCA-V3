import { lazy, Suspense } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Skeleton } from '@/components/ui/skeleton';
import { useCapabilities } from '@/features/auth/use-capabilities';
import type { AnalyticsScope } from '../model/analytics-scope';
import { breakdownModesFor } from '../model/money-access';
import { BREAKDOWN_MODES } from '../model/view-modes';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

const PAGES = {
  tree: lazy(() => import('./loss-tree-tab').then((module) => ({ default: module.LossTreeTab }))),
  opportunities: lazy(() => import('./opportunities-tab').then((module) => ({ default: module.OpportunitiesTab }))),
  'repeat-causes': lazy(() => import('./repeat-causes-tab').then((module) => ({ default: module.RepeatCausesTab }))),
  'loss-events': lazy(() => import('./loss-events').then((module) => ({ default: module.LossEvents }))),
};
export interface LossesTabProps { scope: AnalyticsScope; onChange: (patch: Partial<AnalyticsScope>) => void; }

/**
 * A loss tree link written with a valuation metric (`?metric=margin`, before owner 13 Dec 2026 moved money to Top
 * opportunities) opens Top opportunities in that view; without money it shows the tree's lost quantity.
 */
function valueTreeRedirect(params: URLSearchParams, key: string | null, canViewMoney: boolean): string | null {
  const metric = params.get('metric');
  if (!canViewMoney || (key !== null && key !== 'tree') || !metric || metric === 'qty') return null;
  const next = new URLSearchParams(params);
  next.delete('metric');
  next.set('breakdown', 'opportunities');
  if (metric === 'value') next.delete('value');
  else next.set('value', metric);
  return `?${next.toString()}`;
}

export function LossesTab({ scope, onChange }: LossesTabProps) {
  const [params] = useLatestSearchParams();
  const { pathname } = useLocation();
  const { canViewMoney } = useCapabilities();
  const modes = breakdownModesFor(BREAKDOWN_MODES, canViewMoney);
  const asked = params.get('breakdown');
  const key = modes.some((mode) => mode.value === asked) ? asked : null;
  const redirect = valueTreeRedirect(params, key, canViewMoney);
  if (redirect) return <Navigate to={{ pathname, search: redirect }} replace />;
  const Content = PAGES[key && key in PAGES ? key as keyof typeof PAGES : 'tree'];
  return <Suspense fallback={<Skeleton className="h-64 w-full" />}><Content scope={scope} onChange={onChange} /></Suspense>;
}
