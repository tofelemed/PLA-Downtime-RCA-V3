import { EntityManager } from 'typeorm';
import { Dec, toDec } from '../../domain/actuals/decimal';
import { aggregateKindOf, GroupTerms } from '../../domain/kpi/aggregate';
import { KpiLevel, KpiMetric } from '../../domain/kpi/kpi.types';
import { DECLARED_BASIS } from '../../domain/kpi/reconciled-terms';
import { weekKeySql } from '../../domain/calendar/week-start';
import { ReportScope } from './report-scope';
import {
  PERIOD_UNKNOWN,
  UNKNOWN_DENOMINATOR,
  UNKNOWN_EXCLUDED,
  UNKNOWN_NUMERATOR,
  unknownTimeTerms,
} from './unknown-time-sql';

/**
 * Periods of the report (start in [from, to), tenant and units) with the run each one shows: the latest
 * approved revision's run, else (unless approvedOnly) the open revision's run. $1 tenant, $2 units,
 * $3 from, $4 to, $5 the selection (jsonb: `approvedOnly`, and when given `shiftNames`, `crewIds`,
 * `productIds` — the downtime page filters; a product keeps the periods with a current slice of it; the PLA
 * line reports move it to `lineProductIds`, which filters lines and not periods, `lineProductScope`).
 */
export const SHOWN = `WITH shown AS (
  SELECT p."id" AS "period_id", p."unit_id", p."local_date", p."shift_name", p."grain", si."crew_id",
         cur."current_run_id" AS "run_id", cur."lifecycle"::text AS "lifecycle", cur."id" AS "revision_id"
    FROM "current_production_periods" p
    LEFT JOIN "shift_instances" si ON si."id" = p."shift_instance_id"
    LEFT JOIN LATERAL (SELECT ar."id", ar."current_run_id", ar."lifecycle" FROM "accounting_revisions" ar
                        WHERE ar."period_id" = p."id" AND ar."current_run_id" IS NOT NULL
                          AND (ar."lifecycle" = 'approved'
                               OR (NOT ($5::jsonb->>'approvedOnly')::boolean AND ar."lifecycle" IN ('draft', 'in_review')))
                        ORDER BY (ar."lifecycle" = 'approved') DESC, ar."revision" DESC LIMIT 1) cur ON true
   WHERE p."tenant_id" = $1 AND p."unit_id" = ANY($2::uuid[]) AND p."utc_start" >= $3 AND p."utc_start" < $4
     AND (NOT ($5::jsonb ? 'shiftNames')
          OR p."shift_name" IN (SELECT jsonb_array_elements_text($5::jsonb->'shiftNames')))
     AND (NOT ($5::jsonb ? 'crewIds')
          OR si."crew_id"::text IN (SELECT jsonb_array_elements_text($5::jsonb->'crewIds')))
     AND (NOT ($5::jsonb ? 'productIds') OR EXISTS (
          SELECT 1 FROM "period_product_slices" ps
           WHERE ps."period_id" = p."id" AND ps."tenant_id" = p."tenant_id" AND ps."superseded_at" IS NULL
             AND ps."product_id"::text IN (SELECT jsonb_array_elements_text($5::jsonb->'productIds')))))`;

/**
 * The plant month (`YYYY-MM`) of a local date in the plant's own calendar: Solar Hijri months on a Persian
 * plant (`jalali_month_key`, `1405-07`), Gregorian otherwise ($1 = tenant; settings audit, 21 Oct 2026).
 */
export function plantMonthSql(dateSql: string): string {
  return `CASE WHEN (SELECT t."calendar_system" FROM "tenants" t WHERE t."id"::text = $1::text) = 'persian'
    THEN jalali_month_key(${dateSql}) ELSE to_char(${dateSql}, 'YYYY-MM') END`;
}

/** Site-local grouping keys (AN03): the period's stored operational date and shift label, never UTC. */
export const TIME_GROUPS: Readonly<Record<string, string>> = {
  period: `s."period_id"::text`,
  shift: `s."local_date"::text || ' ' || COALESCE(s."shift_name", '')`,
  day: `s."local_date"::text`,
  // the plant's week (DT-10): ISO key for Monday weeks, else the date of the week's first day; $1 = tenant
  week: weekKeySql(
    `s."local_date"`,
    `(SELECT t."week_start" FROM "tenants" t WHERE t."id"::text = $1::text)`,
  ),
  month: plantMonthSql(`s."local_date"`),
  unit: `s."unit_id"::text`,
  crew: `s."crew_id"::text`,
};

/**
 * P4 4.10a (F4, T02): shift and crew groupings read shift periods only; a day accounted as one daily total has no
 * shift or crew figure (the report lists it in `dayAccounted` instead). Other groupings keep every period.
 */
export function grainFilterOf(groupSql: string): string | null {
  return groupSql === TIME_GROUPS.shift || groupSql === TIME_GROUPS.crew
    ? `s."grain" = 'shift'`
    : null;
}

const whereOf = (predicates: ReadonlyArray<string | null | undefined>) => {
  const kept = predicates.filter((p): p is string => Boolean(p));
  return kept.length > 0
    ? `WHERE ${kept.map((p) => `(${p})`).join(' AND ')}`
    : '';
};

export const params = (scope: ReportScope) => [
  scope.tenantId,
  scope.unitIds,
  scope.from,
  scope.to,
  JSON.stringify({ approvedOnly: scope.approvedOnly, ...scope.selection }),
];

export interface PeriodStats {
  periods: number;
  withRun: number;
  approved: number;
  runIds: string[];
}

export async function periodStats(
  manager: EntityManager,
  scope: ReportScope,
): Promise<PeriodStats> {
  const [row]: Array<{
    periods: number;
    with_run: number;
    approved: number;
    run_ids: string[] | null;
  }> = await manager.query(
    `${SHOWN} SELECT count(*)::int AS "periods", count(s."run_id")::int AS "with_run",
              count(*) FILTER (WHERE s."lifecycle" = 'approved')::int AS "approved",
              array_agg(DISTINCT s."run_id" ORDER BY s."run_id") FILTER (WHERE s."run_id" IS NOT NULL) AS "run_ids"
         FROM shown s`,
    params(scope),
  );
  return {
    periods: row.periods,
    withRun: row.with_run,
    approved: row.approved,
    runIds: row.run_ids ?? [],
  };
}

/** The `oee_policy` versions the runs applied, as `kind@version`. */
export async function policyVersions(
  manager: EntityManager,
  runIds: readonly string[],
): Promise<string[]> {
  if (runIds.length === 0) return [];
  const rows: Array<{ ref: string }> = await manager.query(
    `SELECT DISTINCT (pv->>'kind') || '@' || (pv->>'version') AS "ref"
       FROM "calculation_runs" r, jsonb_array_elements(r."policy_versions") pv
      WHERE r."id" = ANY($1::uuid[]) AND pv->>'kind' = 'oee_policy' ORDER BY 1`,
    [runIds],
  );
  return rows.map((r) => r.ref);
}

interface TermsRow {
  group_key: string | null;
  metric: KpiMetric;
  rows: number;
  complete: number;
  numerator: string | null;
  denominator: string | null;
  min_value: string | null;
  provisional_rows: number;
  policies: number;
  reasons: string[] | null;
  unknown_excluded: string | null;
  unapproved: number;
}

export type GroupedTerms = Map<string | null, Map<KpiMetric, GroupTerms>>;

function toTerms(row: TermsRow): GroupTerms {
  return {
    numerator: toDec(row.numerator),
    denominator: toDec(row.denominator),
    minValue: toDec(row.min_value),
    rows: row.rows,
    complete: row.complete,
    provisionalRows: row.provisional_rows,
    policies: row.policies,
    reasons: row.reasons ?? [],
    unknownExcluded: toDec(row.unknown_excluded),
    unapproved: row.unapproved,
  };
}

/** Terms present: numerator and denominator (amounts: the numerator; coverage: the value). */
/**
 * OEE components that are summed over the periods their OEE counts (DT-10): a period without output data
 * has availability but no performance / quality / OEE, so counting it in A alone would break A × P × Q =
 * OEE over several periods. The reconciled family follows `reconciled_oee` the same way.
 */
const OEE_FAMILY: readonly KpiMetric[] = [
  'availability',
  'performance',
  'quality',
];
const RECONCILED_FAMILY: readonly KpiMetric[] = [
  'reconciled_availability',
  'reconciled_performance',
  'reconciled_quality',
];

/** A row counts when its terms are present, and an OEE component only where its OEE is complete too. */
const COMPLETE = `(k."numerator" IS NOT NULL AND (k."denominator" IS NOT NULL OR m."metric" = ANY($8::kpi_metric[]))
  AND (NOT (m."metric" = ANY($9::kpi_metric[]) OR m."metric" = ANY($10::kpi_metric[])) OR EXISTS (
    SELECT 1 FROM "kpi_results" o
     WHERE o."tenant_id" = $1 AND o."run_id" = k."run_id" AND o."scope" = k."scope"
       AND o."metric" = CASE WHEN m."metric" = ANY($10::kpi_metric[]) THEN 'reconciled_oee'::kpi_metric ELSE 'oee'::kpi_metric END
       AND o."numerator" IS NOT NULL AND o."denominator" IS NOT NULL)))`;

/**
 * A shown period without a run whose open revision has one: calculated, but left out by approved only (UI review 39.3 /
 * 40.4). Without approved only a period without a shown run has no calculation at all, so this is never true there.
 * Uses UQ_accounting_revisions_period_revision.
 */
const UNAPPROVED = `s."run_id" IS NULL AND EXISTS (SELECT 1 FROM "accounting_revisions" ua
  WHERE ua."period_id" = s."period_id" AND ua."current_run_id" IS NOT NULL AND ua."lifecycle" IN ('draft', 'in_review'))`;

/**
 * A stored KPI row's reason as reports show it. Fix wave 9: a declared run stored before KPI 2.14.5 says
 * `capacity_ledger_missing` for its reconciled PLA OEE; its run's loss basis makes that `declared_basis` (the declared
 * basis keeps the capacity figures out). The run is looked up only for that reason (primary key).
 */
const SHOWN_REASON = `CASE WHEN k."reason" = 'capacity_ledger_missing' AND EXISTS (
      SELECT 1 FROM "calculation_runs" r WHERE r."id" = s."run_id" AND r."loss_basis" = 'declared')
    THEN '${DECLARED_BASIS}' ELSE k."reason" END`;

export interface KpiGroupSpec {
  /** SQL group key (a `TIME_GROUPS` entry, or the product of the slice rows) */
  groupSql: string;
  metrics: readonly KpiMetric[];
  level: KpiLevel;
  /**
   * Owner decision 2026-10-19 "Unknown time is never available time" (period level only): the period's
   * unknown state seconds are taken out of these metrics' terms (`UNKNOWN_TIME_TERMS`). Absent = stored terms.
   */
  excludeUnknownTime?: boolean;
}

/**
 * Σ numerators and Σ denominators of the stored KPI rows per group and metric, in SQL (AN03: never an
 * average of values). A period without a shown run or without the row counts as a missing row.
 */
export async function kpiGroups(
  manager: EntityManager,
  scope: ReportScope,
  spec: KpiGroupSpec,
): Promise<GroupedTerms> {
  const amounts = spec.metrics.filter((m) => aggregateKindOf(m) === 'amount');
  const join = spec.level === 'period' ? 'LEFT JOIN' : 'JOIN';
  const unknown = unknownTimeTerms(
    spec.excludeUnknownTime === true && spec.level === 'period',
  );
  const rows: TermsRow[] = await manager.query(
    `${SHOWN}
     SELECT ${spec.groupSql} AS "group_key", m."metric", count(*)::int AS "rows",
            count(*) FILTER (WHERE ${COMPLETE})::int AS "complete",
            (sum(${UNKNOWN_NUMERATOR}) FILTER (WHERE ${COMPLETE}))::text AS "numerator",
            (sum(${UNKNOWN_DENOMINATOR}) FILTER (WHERE ${COMPLETE}))::text AS "denominator",
            (sum(${UNKNOWN_EXCLUDED}) FILTER (WHERE ${COMPLETE}))::text AS "unknown_excluded",
            min(k."value")::text AS "min_value",
            count(*) FILTER (WHERE k."quality" = 'provisional')::int AS "provisional_rows",
            count(DISTINCT k."policy_id")::int AS "policies",
            array_remove(array_agg(DISTINCT ${SHOWN_REASON}) FILTER (WHERE k."value" IS NULL), NULL) AS "reasons",
            count(*) FILTER (WHERE ${UNAPPROVED})::int AS "unapproved"
       FROM shown s LEFT JOIN LATERAL ${PERIOD_UNKNOWN} ON true
       CROSS JOIN unnest($6::kpi_metric[]) AS m("metric")
       ${join} "kpi_results" k ON k."run_id" = s."run_id" AND k."tenant_id" = $1 AND k."metric" = m."metric"
                               AND k."scope"->>'level' = $7
      ${whereOf([grainFilterOf(spec.groupSql)])}
      GROUP BY 1, 2 ORDER BY 1, 2`,
    [
      ...params(scope),
      spec.metrics,
      spec.level,
      amounts,
      OEE_FAMILY,
      RECONCILED_FAMILY,
      unknown.numerator,
      unknown.denominator,
    ],
  );
  const grouped: GroupedTerms = new Map();
  for (const row of rows) {
    const byMetric =
      grouped.get(row.group_key) ?? new Map<KpiMetric, GroupTerms>();
    byMetric.set(row.metric, toTerms(row));
    grouped.set(row.group_key, byMetric);
  }
  return grouped;
}

export interface BreakdownSpec {
  groupSql: string;
  metric: 'downtime_total' | 'stop_count';
  dimension: string;
  scheduleClass: string | null;
  includeMicroStops: boolean;
  /** extra join (reason tree) */
  join?: string;
  /** extra predicate over the joined rows; its parameters are `extraParams` from $10 on */
  where?: string;
  extraParams?: readonly unknown[];
}

/** One breakdown group: its key, and for derived starvation (key null) the origin unit (D-P7-9). */
export interface BreakdownCell {
  key: string | null;
  amount: Dec;
  periods: number;
  /** derived starvation: the upstream unit it is charged to; null for every other group (7.7d) */
  originUnitId: string | null;
  /** derived starvation: the upstream stop is still open in a shown run */
  ongoing: boolean;
}

/**
 * Σ downtime breakdown cells per group (seconds or occurrences), largest first (Pareto). Null-key cells of derived
 * starvation group by their origin unit, apart from "Not coded" (D-P7-9).
 */
export async function breakdownGroups(
  manager: EntityManager,
  scope: ReportScope,
  spec: BreakdownSpec,
): Promise<BreakdownCell[]> {
  const rows: Array<{
    group_key: string | null;
    origin_unit_id: string | null;
    ongoing: boolean;
    amount: string;
    periods: number;
  }> = await manager.query(
    `${SHOWN}
     SELECT ${spec.groupSql} AS "group_key", k."scope"->'origin'->>'unitId' AS "origin_unit_id",
            COALESCE(bool_or((k."scope"->'origin'->>'ongoing')::boolean), false) AS "ongoing",
            sum(k."numerator")::text AS "amount", count(DISTINCT s."period_id")::int AS "periods"
       FROM shown s
       JOIN "kpi_results" k ON k."run_id" = s."run_id" AND k."tenant_id" = $1 AND k."metric" = $6::kpi_metric
                           AND k."scope"->>'level' = 'breakdown' AND k."scope"->>'dimension' = $7
                           AND ($8::text IS NULL OR k."scope"->>'scheduleClass' = $8)
                           AND ($9 OR k."scope"->>'stopKind' = 'availability')
       ${spec.join ?? ''}
       ${whereOf([grainFilterOf(spec.groupSql), spec.where])}
      GROUP BY 1, 2 ORDER BY sum(k."numerator") DESC, 1, 2`,
    [
      ...params(scope),
      spec.metric,
      spec.dimension,
      spec.scheduleClass,
      spec.includeMicroStops,
      ...(spec.extraParams ?? []),
    ],
  );
  return rows.map((r) => ({
    key: r.group_key,
    amount: new Dec(r.amount),
    periods: r.periods,
    originUnitId: r.origin_unit_id,
    ongoing: r.ongoing,
  }));
}
