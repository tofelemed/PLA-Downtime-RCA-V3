/**
 * Addresses of an investigation's actions (P03 D9, 14 Dec 2026): each action has its own record page
 * `/rca/<case>/actions/<action>`; the old anchor `/rca/<case>/actions#action-<id>` redirects to it.
 */

/** DOM id of the Actions card: the list's "Actions done" drill (`/rca/<id>/actions#rca-actions`). */
export const ACTIONS_ANCHOR = 'rca-actions';

/** The old anchor of one action's row, `action-<id>`, still read by the redirect. */
export const actionAnchorOf = (actionId: string): string => `action-${actionId}`;

/** The action record page under an investigation's base path (`/rca/<id>`). */
export const actionPathOf = (basePath: string, actionId: string): string => `${basePath}/actions/${encodeURIComponent(actionId)}`;

/** The address of one action's record page. */
export const actionHrefOf = (caseId: string, actionId: string): string => actionPathOf(`/rca/${encodeURIComponent(caseId)}`, actionId);

/** The Add action step form under an investigation's base path. */
export const newActionPathOf = (basePath: string): string => `${basePath}/actions/new`;

/** The action id an old `#action-<id>` hash names, else null. */
export function actionIdOfHash(hash: string): string | null {
  const match = /^#action-(.+)$/.exec(hash);
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

/** `?recommendation=<id>` on Add action: the recommendation the new action implements, chosen beforehand. */
export const ACTION_FOR_RECOMMENDATION_PARAM = 'recommendation';

/** Add action with the recommendation chosen ("Create action for this recommendation"). */
export const newActionForRecommendationOf = (basePath: string, recommendationId: string): string =>
  `${newActionPathOf(basePath)}?${ACTION_FOR_RECOMMENDATION_PARAM}=${encodeURIComponent(recommendationId)}`;
