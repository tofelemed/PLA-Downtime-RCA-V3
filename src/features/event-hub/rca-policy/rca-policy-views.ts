import { nextViewMode, type ViewChoice, type ViewMode } from '@/features/pla-analytics/model/view-modes';

export type PolicyView = 'inforce' | 'new' | 'history';

const IN_FORCE: ViewMode = { value: 'inforce', label: 'In force' };
const NEW_VERSION: ViewMode = { value: 'new', label: 'New version' };
const HISTORY: ViewMode = { value: 'history', label: 'Version history' };

/** The URL parameter of the views; a change of view closes an opened version (Ask 3). */
export const VIEW_PARAM = 'view';
export const VERSION_PARAM = 'version';

/**
 * The page's three questions in work order (ruling 3): what applies now, write a new version (manager approvers only),
 * what applied when. In force is the default.
 */
export function policyViews(canWrite: boolean): ViewMode[] {
  return canWrite ? [IN_FORCE, NEW_VERSION, HISTORY] : [IN_FORCE, HISTORY];
}

/** The views as the shared row and its links take them. */
export function viewChoice(canWrite: boolean): ViewChoice {
  return { param: VIEW_PARAM, options: policyViews(canWrite), reset: [VERSION_PARAM] };
}

/** The foot strip's next view (ruling 3): New version or Version history after In force, history after New version, none last. */
export function nextOf(view: string, canWrite: boolean): ViewMode | null {
  return nextViewMode(policyViews(canWrite), view);
}

const isPolicyView = (value: string): value is PolicyView => value === 'inforce' || value === 'new' || value === 'history';

/** The view shown: the asked one when the role is offered it, else In force (a reader at `?view=new`). */
export function viewOf(asked: string | null, canWrite: boolean): PolicyView {
  const offered = policyViews(canWrite).find((option) => option.value === asked)?.value;
  return offered && isPolicyView(offered) ? offered : 'inforce';
}
