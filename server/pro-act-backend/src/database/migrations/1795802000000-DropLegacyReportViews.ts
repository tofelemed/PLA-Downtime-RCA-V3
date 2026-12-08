import { MigrationInterface, QueryRunner } from 'typeorm';

const RLS_ROLE = 'proact_rls_user';

/** The run a v1 reader showed: the approved revision's, else the draft's (`AccountingEngine`). */
const SHOWN_RUN =
  `LEFT JOIN LATERAL (SELECT ar."current_run_id" FROM "accounting_revisions" ar ` +
  `WHERE ar."period_id" = p."id" AND ar."lifecycle" IN ('approved', 'draft') AND ar."current_run_id" IS NOT NULL ` +
  `ORDER BY (ar."lifecycle" = 'approved') DESC, ar."revision" DESC LIMIT 1) cur ON true`;

/** `production_losses_v` as `1792534400000-AccountingEngine` last defined it (the 2.4 columns + plan-ledger totals). */
const PRODUCTION_LOSSES_VIEW =
  `CREATE VIEW "production_losses_v" AS SELECT s."id" AS "slice_id", p."id" AS "period_id", p."tenant_id", ` +
  `p."unit_id", s."product_id", pv."plan_id", p."local_date", p."shift_name", ` +
  `(p."local_date"::text || COALESCE(' ' || p."shift_name", '')) AS "period", p."utc_start", p."utc_end", ` +
  `r."good" AS "actual", r."gross" AS "actual_gross", r."uom" AS "actual_uom", r."quality_state" AS "actual_quality", ` +
  `r."coverage_ratio", pp."target" AS "short_range_plan", pp."quantity_uom" AS "plan_uom", ` +
  `p."current_actuals_run_id" AS "actuals_run_id", cur."current_run_id" AS "calculation_run_id", ` +
  `t."attributed_qty" AS "losses", t."residual_qty" AS "unaccounted_loss", t."gap_qty" AS "gap", ` +
  `t."overproduction_qty" AS "overproduction", t."flags" AS "plan_flags", NULL::text AS "action" ` +
  `FROM "production_periods" p ` +
  `JOIN "period_product_slices" s ON s."period_id" = p."id" AND s."superseded_at" IS NULL ` +
  `LEFT JOIN "plan_periods" pp ON pp."id" = s."plan_period_id" ` +
  `LEFT JOIN "plan_versions" pv ON pv."id" = pp."plan_version_id" ` +
  `LEFT JOIN "actuals_results" r ON r."actuals_run_id" = p."current_actuals_run_id" AND r."slice_id" = s."id" ` +
  `${SHOWN_RUN} LEFT JOIN "period_ledger_totals" t ON t."run_id" = cur."current_run_id" AND t."slice_id" = s."id" AND t."ledger" = 'plan'`;

/** `loss_categories_v` as `1792534400000-AccountingEngine` defined it (the active plan lines of the shown run). */
const LOSS_CATEGORIES_VIEW =
  `CREATE VIEW "loss_categories_v" AS SELECT l."id" AS "loss_line_id", l."tenant_id", p."unit_id", l."period_id", ` +
  `l."slice_id", s."product_id", l."run_id", l."kind"::text AS "category", l."reason_code_id", l."impact_code_id", ` +
  `l."oee_component", l."schedule_class", l."quantity", l."uom", l."basis", l."source", l."cause_event_id", ` +
  `l."segment_start", l."segment_end" ` +
  `FROM "production_periods" p ${SHOWN_RUN} ` +
  `JOIN "loss_lines" l ON l."run_id" = cur."current_run_id" ` +
  `JOIN "period_product_slices" s ON s."id" = l."slice_id" ` +
  `WHERE l."ledger" = 'plan' AND l."state" = 'active' AND l."kind" <> 'residual'`;

const periodKpi = (alias: string, metric: string) =>
  `LEFT JOIN "kpi_results" ${alias} ON ${alias}."run_id" = cur."current_run_id" AND ${alias}."metric" = '${metric}' ` +
  `AND ${alias}."scope"->>'level' = 'period'`;

/** `oee_summaries_v` as `1792793600000-KpiResults` defined it (the period KPIs as legacy percentages and minutes). */
const OEE_SUMMARIES_VIEW =
  `CREATE VIEW "oee_summaries_v" AS SELECT p."id", p."id" AS "period_id", p."tenant_id", p."unit_id", pv."plan_id", ` +
  `(p."local_date"::text || COALESCE(' ' || p."shift_name", '')) AS "period", p."utc_start", p."utc_end", ` +
  `cur."current_run_id" AS "calculation_run_id", cur."lifecycle"::text AS "revision_lifecycle", ` +
  `round(a."value" * 100, 2) AS "availability", round(pf."value" * 100, 2) AS "performance", ` +
  `round(q."value" * 100, 2) AS "quality", round(o."value" * 100, 2) AS "oee", ` +
  `round(a."denominator" / 60, 2) AS "planned_production_time", round(a."numerator" / 60, 2) AS "actual_production_time", ` +
  `round((a."denominator" - a."numerator") / 60, 2) AS "downtime", NULL::uuid AS "organization_id", ` +
  `r."created_at", r."created_at" AS "updated_at" ` +
  `FROM "production_periods" p ` +
  `JOIN LATERAL (SELECT ar."current_run_id", ar."lifecycle" FROM "accounting_revisions" ar ` +
  `WHERE ar."period_id" = p."id" AND ar."current_run_id" IS NOT NULL AND ar."lifecycle" IN ('approved', 'draft', 'in_review') ` +
  `ORDER BY (ar."lifecycle" = 'approved') DESC, ar."revision" DESC LIMIT 1) cur ON true ` +
  `JOIN "calculation_runs" r ON r."id" = cur."current_run_id" ` +
  `LEFT JOIN "plan_versions" pv ON pv."id" = p."selected_plan_version_id" ` +
  `${periodKpi('a', 'availability')} ${periodKpi('pf', 'performance')} ${periodKpi('q', 'quality')} ${periodKpi('o', 'oee')}`;

/** Each view with the statement `down` recreates it with, in creation order. */
const VIEWS: ReadonlyArray<readonly [string, string]> = [
  ['production_losses_v', PRODUCTION_LOSSES_VIEW],
  ['loss_categories_v', LOSS_CATEGORIES_VIEW],
  ['oee_summaries_v', OEE_SUMMARIES_VIEW],
];

/**
 * Phase 8 (8.2d, P4 handover): the v1 read-compatibility views `production_losses_v`, `loss_categories_v` and
 * `oee_summaries_v` go. No code reads them (the source scan lists migrations only): the v2 API serves periods,
 * accounting and KPIs from the tables. No data is lost (a view holds no rows).
 *
 * `down` recreates the three views with the definitions of the migrations that last created them
 * (`AccountingEngine`, `KpiResults`; no later migration names them or renames a column they read) and grants them to
 * the RLS role, as `TenantRowLevelSecurity` did for every relation.
 */
export class DropLegacyReportViews1795802000000 implements MigrationInterface {
  name = 'DropLegacyReportViews1795802000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const [view] of [...VIEWS].reverse()) {
      await queryRunner.query(`DROP VIEW IF EXISTS "${view}"`);
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const roles = (await queryRunner.query(
      `SELECT 1 FROM pg_roles WHERE rolname = $1`,
      [RLS_ROLE],
    )) as unknown[];
    for (const [view, definition] of VIEWS) {
      await queryRunner.query(definition);
      if (roles.length > 0) {
        await queryRunner.query(
          `GRANT SELECT, INSERT, UPDATE, DELETE ON "${view}" TO ${RLS_ROLE}`,
        );
      }
    }
  }
}
