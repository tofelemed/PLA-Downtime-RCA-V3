import { useLocation, useParams } from 'react-router-dom';
import type { RevisionSelector } from '@/api/v2/types/period-overview';

/** The period page's navigation state the form carries in and hands back: the event origin and the grid's filters. */
export interface AdjustmentEntryState {
  listSearch?: string;
  gridSearch?: string;
}

const textOf = (state: unknown, key: keyof AdjustmentEntryState): string | undefined => {
  const value = typeof state === 'object' && state !== null ? (state as Record<string, unknown>)[key] : undefined;
  return typeof value === 'string' ? value : undefined;
};

/** Only the two keys page 10's band exits read; anything else is dropped; undefined when neither is there. */
function entryStateOf(state: unknown): AdjustmentEntryState | undefined {
  const listSearch = textOf(state, 'listSearch');
  const gridSearch = textOf(state, 'gridSearch');
  if (listSearch === undefined && gridSearch === undefined) return undefined;
  return { ...(listSearch !== undefined && { listSearch }), ...(gridSearch !== undefined && { gridSearch }) };
}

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
