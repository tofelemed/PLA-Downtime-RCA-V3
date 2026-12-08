import { useMemo } from 'react';
import { Navigate } from 'react-router-dom';
import { usePlans } from '@/api/v2/queries/plans';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import { PlanChooserFrame } from '@/features/plan-dashboard/plan-chooser-frame';
import { DataState } from '@/features/ux-kit/data-state';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { PLAN_LIST_PATH, periodAccountingTarget, singleUnitOf, type PeriodAccountingTarget } from './period-accounting-target';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

/**
 * `/period-accounting` (UX audit B-5): resolves the plan only when the menu entry is opened (the sidebar itself fetches
 * nothing). One plan valid today opens its period grid; with none or several the page stays here and shows page 9's
 * own frame with the plan selector and one line (UI review 9.1, owner D17: no toast, no redirect, the rail stays on
 * Period accounting). The resolution rule is unchanged. Same header as the period grid (page 9 ruling 23).
 */
export function PeriodAccountingPage() {
  const [params] = useLatestSearchParams();
  const unitId = singleUnitOf(params);
  const plans = usePlans(unitId ?? undefined);
  const { data, hasNextPage } = plans;
  const target = useMemo((): PeriodAccountingTarget | null => {
    if (!data) return null;
    // more plans than one page holds: let the user choose instead of guessing from a partial list
    if (hasNextPage) return { kind: 'list', to: PLAN_LIST_PATH, reason: 'several' };
    return periodAccountingTarget(flattenPages(data.pages), unitId, Date.now());
  }, [data, hasNextPage, unitId]);
  if (target?.kind === 'plan') return <Navigate to={target.to} replace />;
  if (target?.kind === 'list') return <PlanChooserFrame reason={target.reason} />;
  return (
    <Page>
      <PageHeader eyebrow="Production loss analysis" title="Period accounting" />
      <DataState state={plans.isError ? 'error' : 'loading'} error={plans.error} onRetry={() => void plans.refetch()} />
    </Page>
  );
}
