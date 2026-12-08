import { useLocation } from 'react-router-dom';
import { ownPlanOf, periodPath, type OwnPlanSource } from '../model/period-navigation';

/**
 * A period form's own address (`…/adjustments/new`, `…/dispositions/new`) when the route's plan is not the period's: the
 * plan form route for a period with a plan, `/periods/:id/…` for one without, with the query, hash and navigation
 * state kept by the caller's `<Navigate>`. Null while the route is right or the period loads.
 */
export function useOwnPeriodForm(routePlanId: string | null, periodId: string, detail: OwnPlanSource | undefined, form: 'adjustments' | 'dispositions'): string | null {
  const { search, hash } = useLocation();
  const own = ownPlanOf(routePlanId, periodId, detail);
  return own === undefined ? null : `${periodPath(own, periodId)}/${form}/new${search}${hash}`;
}
