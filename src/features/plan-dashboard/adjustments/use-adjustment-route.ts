import { useLocation, useParams } from 'react-router-dom';
import type { RevisionSelector } from '@/api/v2/types/period-overview';
import { entryStateOf } from '../model/period-entry-state';

/**
 * The form's address (page 11 ruling 12): the plan and period, the revision the period page showed (`view`, current by
 * default), the way back to Actuals & quality with the period page's query, and the navigation state to hand back.
 */
export function useAdjustmentRoute() {
  const { planId = '', periodId = '' } = useParams();
  const { search, state } = useLocation();
  const view: RevisionSelector = new URLSearchParams(search).get('view') === 'approved' ? 'approved' : 'current';
  return { planId, periodId, view, back: `/plans/${planId}/periods/${periodId}/actuals${search}`, entryState: entryStateOf(state) };
}
