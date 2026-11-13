import { useMemo } from 'react';
import { usePlans } from '@/api/v2/queries/plans';
import { useLoadAllPages } from '@/api/v2/queries/use-load-all-pages';
import { useUnits } from '@/api/v2/queries/units';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import type { PlanView } from '@/api/v2/types/plans';
import { useUnitNames } from '@/features/ux-kit/labels';
import { planOptionLabel } from '../model/plan-options';

/**
 * The plant's plans for the band's plan selector (page 9 rulings 3, 4): 200 a page in server order, named by
 * `planOptionLabel` (the unit added when the plant has several units). `loadAll` fetches the remaining pages (on list
 * open, and when › passes the oldest loaded plan) and resolves with every plan.
 */
export function usePlanOptions() {
  const query = usePlans();
  const unitList = useUnits();
  const units = useUnitNames();
  const { data, hasNextPage } = query;
  const plans = useMemo(() => flattenPages(data?.pages), [data]);
  const multiUnit = flattenPages(unitList.data?.pages).length > 1;
  const options = useMemo(
    () => plans.map((plan) => ({ value: plan.id, label: planOptionLabel(plan, units.nameOf(plan.version.unitId), multiUnit) })),
    [plans, units, multiUnit],
  );
  const loadAll: () => Promise<PlanView[]> = useLoadAllPages(query);
  return { plans, options, loadAll, hasMore: Boolean(hasNextPage) };
}
