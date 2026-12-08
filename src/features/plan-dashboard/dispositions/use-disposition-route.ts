import { useLocation, useParams } from 'react-router-dom';
import type { RevisionSelector } from '@/api/v2/types/period-overview';
import { SUPERSEDES_PARAM } from '../model/disposition-form';
import { dispositionReturn, returnPath } from '../model/disposition-route';
import { entryStateOf } from '../model/period-entry-state';

/**
 * The form's address (page 12 ruling 14): the plan (none at `/periods/:periodId/dispositions/new`) and period, the corrected disposition (`?supersedes=`), the revision
 * the period page showed (`view`, current by default), the way back to Actuals & quality with the period page's query
 * (`supersedes` dropped) and the navigation state to hand back.
 */
export function useDispositionRoute() {
  const route = useParams();
  const planId = route.planId ?? null;
  const periodId = route.periodId ?? '';
  const { search, state } = useLocation();
  const params = new URLSearchParams(search);
  const ret = dispositionReturn(planId, periodId, search);
  const view: RevisionSelector = params.get('view') === 'approved' ? 'approved' : 'current';
  return { planId, periodId, view, supersedesId: params.get(SUPERSEDES_PARAM), ret, back: returnPath(ret), entryState: entryStateOf(state) };
}
