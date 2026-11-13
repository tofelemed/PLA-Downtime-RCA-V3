import type { PlanListValues } from '../model/plan-list-filters';
import { useSearchParam } from './use-unit-param';

/** The plan list's filters as the URL holds them (`unitId`, `state`; page 33 ruling 4). */
export function usePlanListValues(): PlanListValues {
  const [unitId] = useSearchParam('unitId');
  const [state] = useSearchParam('state');
  return { unitId, state };
}
