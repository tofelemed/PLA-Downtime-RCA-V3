/**
 * Deep-link targets on an investigation's Recommendations & actions (page 19 phase E; page 18 build-tasks item 2). The
 * app shell's highlight target scrolls to the element whose id the hash names once it renders, focuses it, rings it
 * briefly and announces it, so the actions, which load after the page, need nothing more.
 */

/** DOM id of the Actions card: the list's "3/5 done" drill (`/rca/<id>/actions#rca-actions`). */
export const ACTIONS_ANCHOR = 'rca-actions';

/** DOM id of one action's row: `action-<id>` (the recommendations, the action queue and My work link to it). */
export const actionAnchorOf = (actionId: string): string => `action-${actionId}`;

/** The address of one action on its investigation. */
export const actionHrefOf = (caseId: string, actionId: string): string =>
  `/rca/${encodeURIComponent(caseId)}/actions#${encodeURIComponent(actionAnchorOf(actionId))}`;
