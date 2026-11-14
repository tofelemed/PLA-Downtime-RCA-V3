/**
 * The plan a period's page is opened under (`/plans/:planId/periods/:periodId`; UI review 36.1 / 37.2, owner D21): the
 * plan of the period's selected plan version; otherwise a plan of the period's own unit. A declared accounting unit's
 * periods are never resolved against a plan version (their target comes from OT), and the app already opens them under
 * their unit's plan (HDPE-TRAIN's declared days under plan 274b143e…: the period page lists a period outside its plan's
 * window by the unit's periods, owner 10.10). Of the unit's plan versions: an approved one first, then the latest that
 * starts at or before the period, else the earliest after it. Null only when the unit has no plan at all.
 *
 * `alias` names a row with `tenant_id`, `unit_id`, `utc_start` and `selected_plan_version_id` (a production period).
 * Uses the plan_versions primary key and IDX_plan_versions_tenant_unit.
 */
export function periodPlanIdSql(alias: string): string {
  return `COALESCE(
    (SELECT pp_sel."plan_id" FROM "plan_versions" pp_sel
      WHERE pp_sel."id" = ${alias}."selected_plan_version_id"),
    (SELECT pp_unit."plan_id" FROM "plan_versions" pp_unit
      WHERE pp_unit."tenant_id" = ${alias}."tenant_id" AND pp_unit."unit_id" = ${alias}."unit_id"
      ORDER BY (pp_unit."approval_state" = 'approved') DESC, (pp_unit."valid_from" <= ${alias}."utc_start") DESC,
               CASE WHEN pp_unit."valid_from" <= ${alias}."utc_start" THEN pp_unit."valid_from" END DESC NULLS LAST,
               pp_unit."valid_from", pp_unit."id"
      LIMIT 1))::text`;
}
