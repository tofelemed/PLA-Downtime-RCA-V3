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

/** The run's plan ledger carries a target (OT planned, or the plan the policy names) on one of its slices. */
const RUN_HAS_TARGET = `EXISTS (SELECT 1 FROM "period_ledger_totals" dc_tot
                    WHERE dc_tot."run_id" = dc_run."id" AND dc_tot."ledger" = 'plan' AND dc_tot."target_qty" IS NOT NULL)`;

/**
 * The current run of the period's latest revision that is not cancelled was calculated declared on its unit: its
 * recorded basis (P4 4.2b), else — a run calculated before P4 — its `loss_accounting` snapshot under the legacy
 * accounting-unit rule.
 */
function declaredRunWhere(alias: string, extra: string): string {
  return `EXISTS (SELECT 1 FROM (SELECT dc_rev."current_run_id" FROM "accounting_revisions" dc_rev
                          WHERE dc_rev."period_id" = ${alias}."id" AND dc_rev."lifecycle" <> 'cancelled'
                          ORDER BY dc_rev."revision" DESC LIMIT 1) dc_last
      JOIN "calculation_runs" dc_run ON dc_run."id" = dc_last."current_run_id"
     WHERE (dc_run."loss_basis" = 'declared'
            OR (dc_run."loss_basis" IS NULL AND EXISTS (SELECT 1
                  FROM jsonb_array_elements(dc_run."policy_versions") dc_ver
                  JOIN "accounting_policies" dc_pol ON dc_pol."id" = (dc_ver->>'id')::uuid
                 WHERE dc_ver->>'kind' = 'loss_accounting' AND dc_pol."body"->>'lossBasis' = 'declared'
                   AND (dc_pol."body"->>'accountingUnitId' IS NULL
                        OR lower(dc_pol."body"->>'accountingUnitId') = ${alias}."unit_id"::text))))${extra})`;
}

/**
 * Owner decisions D21 (13 Nov 2026, month close Ask 1 "Count declared periods") and D31 (15 Nov 2026, UI review 37.6
 * "Block the close"): P-0 predates declared accounting (2026-10-27); a declared accounting unit takes its target from
 * OT, not from a Traverse Forge plan version. Its period counts once the current run of its latest revision that is not
 * cancelled was calculated declared on the period's unit (the run's recorded basis; before P4 its `loss_accounting`
 * snapshot under `legacyLossBasis`: the accounting unit, or every unit when none is named) — with or without a target. A declared period whose OT target
 * is missing therefore counts, waits for approval (which needs the OT figures) and so blocks the quantity close. The
 * run's own snapshot decides, never today's policy: each period keeps its regime.
 *
 * `alias` names a production period. Uses UQ_accounting_revisions_period_revision and the primary keys of
 * calculation_runs and accounting_policies.
 */
export function declaredRunSql(alias: string): string {
  return declaredRunWhere(alias, '');
}

/**
 * A period counted by its declared run (`declaredRunSql`) whose run's plan ledger has no target on any slice: the OT
 * planned figure (or the plan the policy names) is missing, so the period cannot be approved and holds the close
 * (owner D31, UI review 37.6). Uses UQ_period_ledger_totals_run_slice_ledger besides `declaredRunSql`'s indexes.
 */
export function declaredTargetMissingSql(alias: string): string {
  return declaredRunWhere(alias, `\n       AND NOT ${RUN_HAS_TARGET}`);
}

/**
 * The one coverage rule of the app (owner D31, "one coverage rule across the app"): an approved plan (P-0) or a
 * declared run (D21, D31). The month close and its work lists read it (prerequisites, days without a plan or target,
 * the reconciliation queue, SLA reminders and escalations), and so do the reports (data coverage, the OEE groups no
 * plan or target covers, bad actors' periods left out, the reconciliation status report). `alias` names a production
 * period.
 */
export function closeCoveredSql(alias: string): string {
  return `(${planCoveredSql(alias)} OR ${declaredRunSql(alias)})`;
}
