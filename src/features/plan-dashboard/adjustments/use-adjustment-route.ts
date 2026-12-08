import { useLocation, useParams } from 'react-router-dom';
import type { RevisionSelector } from '@/api/v2/types/period-overview';
import { entryStateOf } from '../model/period-entry-state';
import { periodPath } from '../model/period-navigation';

/**
 * The form's address (page 11 ruling 12): the plan (none at `/periods/:periodId/adjustments/new`) and period, the revision the period page showed (`view`, current by
 * default), the way back to Actuals & quality with the period page's query, and the navigation state to hand back.
 */
export function useAdjustmentRoute() {
  const params = useParams();
  const planId = params.planId ?? null;
  const periodId = params.periodId ?? '';
  const { search, state } = useLocation();
  const view: RevisionSelector = new URLSearchParams(search).get('view') === 'approved' ? 'approved' : 'current';
  return { planId, periodId, view, back: `${periodPath(planId, periodId, 'actuals')}${search}`, entryState: entryStateOf(state) };
}
