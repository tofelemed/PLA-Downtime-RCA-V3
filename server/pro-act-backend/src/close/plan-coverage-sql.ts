/**
 * Owner decision 2026-10-19 (QA audit P-0): a production period that no approved plan covers is shown as
 * "No approved plan covers this period" and is left out of work lists and month-close prerequisites until
 * it is planned. A period is plan-covered when its slices were resolved against a plan version, or when an
 * approved plan of the accounting baseline (the plans the slice resolver reads) overlaps it — e.g. a plan
 * approved after the period was materialized, before the next recalculation.
 *
 * `alias` names a row with `tenant_id`, `unit_id`, `utc_start`, `utc_end` (a production period or a shift
 * instance); `selected` the plan-version column, when the row has one. Uses IDX_plan_periods_tenant_unit_start.
 */
export function planCoveredSql(alias: string, selected = true): string {
  const approvedPlanOverlaps = `EXISTS (SELECT 1 FROM "plan_periods" pp
      JOIN "plan_versions" pv ON pv."id" = pp."plan_version_id" AND pv."approval_state" = 'approved'
      JOIN "plan_scenarios" ps ON ps."id" = pv."scenario_id" AND ps."is_accounting_baseline"
     WHERE pp."tenant_id" = ${alias}."tenant_id" AND pp."unit_id" = ${alias}."unit_id"
       AND pp."utc_start" < ${alias}."utc_end" AND pp."utc_end" > ${alias}."utc_start")`;
  if (!selected) return approvedPlanOverlaps;
  return `(${alias}."selected_plan_version_id" IS NOT NULL OR ${approvedPlanOverlaps})`;
}

/**
 * Owner decision 2026-11-13 (D21, month close Ask 1 "Count declared periods"): P-0 predates declared accounting
 * (2026-10-27); a declared accounting unit takes its target from OT, not from a Traverse Forge plan version. Its
 * period is covered by its declared target when the current run of its latest revision that is not cancelled was
 * calculated with a `loss_accounting` snapshot that is declared on the period's unit (`lossBasisForUnit`: the
 * accounting unit, or every unit when none is named) and the run's plan ledger carries a target (OT planned, or the
 * plan the policy names). The run's own snapshot decides, never today's policy: each period keeps its regime. A
 * declared period whose run has no target (OT figures missing) stays uncovered.
 *
 * `alias` names a production period. Uses UQ_accounting_revisions_period_revision, the primary keys of
 * calculation_runs and accounting_policies, and UQ_period_ledger_totals_run_slice_ledger.
 */
export function declaredTargetSql(alias: string): string {
  return `EXISTS (SELECT 1 FROM (SELECT dc_rev."current_run_id" FROM "accounting_revisions" dc_rev
                          WHERE dc_rev."period_id" = ${alias}."id" AND dc_rev."lifecycle" <> 'cancelled'
                          ORDER BY dc_rev."revision" DESC LIMIT 1) dc_last
      JOIN "calculation_runs" dc_run ON dc_run."id" = dc_last."current_run_id"
      CROSS JOIN LATERAL jsonb_array_elements(dc_run."policy_versions") dc_ver
      JOIN "accounting_policies" dc_pol ON dc_pol."id" = (dc_ver->>'id')::uuid
     WHERE dc_ver->>'kind' = 'loss_accounting' AND dc_pol."body"->>'lossBasis' = 'declared'
       AND (dc_pol."body"->>'accountingUnitId' IS NULL
            OR lower(dc_pol."body"->>'accountingUnitId') = ${alias}."unit_id"::text)
       AND EXISTS (SELECT 1 FROM "period_ledger_totals" dc_tot
                    WHERE dc_tot."run_id" = dc_run."id" AND dc_tot."ledger" = 'plan' AND dc_tot."target_qty" IS NOT NULL))`;
}

/**
 * The coverage the month close and its work lists read (prerequisites, days without an approved plan, the
 * reconciliation queue, SLA reminders and escalations): an approved plan (P-0) or a declared target (D21).
 * Reports keep `planCoveredSql`. `alias` names a production period.
 */
export function closeCoveredSql(alias: string): string {
  return `(${planCoveredSql(alias)} OR ${declaredTargetSql(alias)})`;
}
