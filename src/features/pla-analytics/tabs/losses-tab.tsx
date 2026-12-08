import { lazy, Suspense } from 'react';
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

export function LossesTab({ scope, onChange }: LossesTabProps) {
  const [params] = useLatestSearchParams();
  const modes = breakdownModesFor(BREAKDOWN_MODES, useCapabilities().canViewMoney);
  const asked = params.get('breakdown');
  const key = modes.some((mode) => mode.value === asked) ? asked : null;
  const Content = PAGES[key && key in PAGES ? key as keyof typeof PAGES : 'tree'];
  // "Explore" is in the filter bar (ViewPicker)
  return <Suspense fallback={<Skeleton className="h-64 w-full" />}><Content scope={scope} onChange={onChange} /></Suspense>;
}
