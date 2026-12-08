/**
 * The plan of a period's page (`/plans/:planId/periods/:periodId`): the plan of the period's selected plan version;
 * null without one. A period without a plan (a declared unit's day whose target comes from the OT feed) has its own
 * page, `/periods/:periodId` (owner, 8 Dec 2026), so no list borrows another plan of its unit for it any more (this
 * replaces the unit-plan fallback of UI review 36.1 / 37.2).
 *
 * `alias` names a row with `selected_plan_version_id` (a production period). Uses the plan_versions primary key.
 */
export function periodPlanIdSql(alias: string): string {
  return `(SELECT pp_sel."plan_id" FROM "plan_versions" pp_sel
      WHERE pp_sel."id" = ${alias}."selected_plan_version_id")::text`;
}

/**
 * The period page's address in SQL (`'/plans/<plan>/periods/<period>'`, or `'/periods/<period>'` without a plan);
 * `periodIdSql` is the period id expression, `alias` the period row of `periodPlanIdSql`.
 */
export function periodPageSql(alias: string, periodIdSql: string): string {
  return `COALESCE('/plans/' || ${periodPlanIdSql(alias)} || '/periods/', '/periods/') || ${periodIdSql}`;
}
