/**
 * The one definition of an RCA action waiting for its effectiveness result (the `GET /v2/rcas/summary` count
 * "Effectiveness pending" and the `effectiveness=pending` filter of `GET /v2/rca-actions`, owner D22, page 39 Ask 4):
 * a baseline is set, no post-action result is in, the verification window has an end, and the action is not
 * cancelled. `alias` is the SQL alias of `rca_actions`.
 */
export const actionEffectivenessPendingSql = (alias: string): string =>
  `(${alias}."baseline" IS NOT NULL AND ${alias}."post_action" IS NULL AND ${alias}."verification_window_end" IS NOT NULL AND ${alias}."status"::text <> 'cancelled')`;

/** Values of the `effectiveness` filter of `GET /v2/rca-actions`. */
export const ACTION_EFFECTIVENESS_FILTERS = ['pending'] as const;
export type ActionEffectivenessFilter =
  (typeof ACTION_EFFECTIVENESS_FILTERS)[number];
