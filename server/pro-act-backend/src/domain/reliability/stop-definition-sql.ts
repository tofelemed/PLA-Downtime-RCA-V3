/**
 * D-P7-4 in SQL, for set-based readers that cannot call the TS predicates per row (`stop-definition.ts`): the
 * coding gate counts, the uncoded-backlog producer, its resolution and refresh, the long-stop alert, the RCA
 * incident and cumulative inputs and the bad-actor seconds. Each fragment takes the alias of a
 * `production_events` row and adds no query parameter.
 */

/** A live downtime event with stopping impact (any schedule class). */
export const STOP_CANDIDATE_SQL = (a: string): string =>
  `${a}."physical_type" = 'downtime' AND ${a}."physical_state" IN ('open', 'closed') ` +
  `AND ${a}."impact_mode" NOT IN ('none', 'fractional')`;

/** A downtime event with stopping impact classed unplanned or not classified (`unknown`). */
export const UNPLANNED_STOP_SQL = (a: string): string =>
  `${a}."physical_type" = 'downtime' AND ${a}."schedule_class" IN ('unplanned', 'unknown') ` +
  `AND ${a}."impact_mode" NOT IN ('none', 'fractional')`;

/** The live stopping events of the occurrence of `a` (IDX_production_events_tenant_occurrence). */
const sameOccurrence = (x: string, a: string) =>
  `${x}."tenant_id" = ${a}."tenant_id" AND ${x}."occurrence_id" = ${a}."occurrence_id" AND ${STOP_CANDIDATE_SQL(x)}`;

/** The approved `oee_policy` in force for the unit of `a` at the occurrence start (as `policyBodiesInForce`). */
const policyAt = (a: string) => `LEFT JOIN LATERAL (
    SELECT ap."body" FROM "accounting_policies" ap
     WHERE ap."tenant_id" = ${a}."tenant_id" AND ap."policy_kind" = 'oee_policy'
       AND (ap."unit_id" = ${a}."unit_id" OR ap."unit_id" IS NULL)
       AND ap."effective_from" <= occ."start" AND (ap."effective_to" IS NULL OR ap."effective_to" > occ."start")
       AND ap."approved_at" IS NOT NULL
     ORDER BY ap."unit_id" IS NULL, ap."version" DESC
     LIMIT 1) pol ON true`;

/** jsonb field of the policy body, or `fallback` when it is absent or of another type. */
const bodyField = (field: string, type: string, fallback: string) =>
  `CASE WHEN jsonb_typeof(pol."body"->'${field}') = '${type}' THEN pol."body"->'${field}' ELSE '${fallback}'::jsonb END`;

/** A trip reason or a functional failure on any event of the occurrence: never a micro-stop (threshold 0). */
const tripOf = (a: string) => `EXISTS (
    SELECT 1 FROM "production_events" t LEFT JOIN "reason_codes" trc ON trc."id" = t."reason_code_id"
     WHERE ${sameOccurrence('t', a)}
       AND (t."failure_severity" IN ('critical', 'degraded')
            OR lower(btrim(trc."code")) IN (
                 SELECT lower(btrim(tc."value")) FROM jsonb_array_elements_text(${bodyField('tripReasonCodes', 'array', '[]')}) tc)))`;

/** The threshold of the asset class of the occurrence's first event with a configured class (null: none). */
const classThresholdOf = (a: string) => `(
    SELECT (cls."value")::numeric FROM "production_events" c
      JOIN "assets" ca ON ca."id" = c."asset_id"
      JOIN jsonb_each_text(${bodyField('microStopSecondsByAssetClass', 'object', '{}')}) cls
        ON lower(btrim(cls."key")) = lower(btrim(ca."asset_type"))
     WHERE ${sameOccurrence('c', a)}
     ORDER BY c."start_time", c."id"
     LIMIT 1)`;

/**
 * True when the occurrence of `a` is a stop, not a micro-stop (the rule of `isStopOccurrence` /
 * `microStopThresholdOf`): Σ of its live stopping events (an open one to `now()`) reaches the threshold of the
 * unit's approved `oee_policy` in force at the occurrence start — 0 with a trip reason or a critical / degraded
 * severity, else the first configured asset class's, else `microStopSeconds`. True when no approved policy is in
 * force (OD7: no code-default threshold). Callers also apply `STOP_CANDIDATE_SQL(a)`.
 */
export const STOP_OCCURRENCE_SQL = (a: string): string => `(
  SELECT pol."body" IS NULL OR occ."seconds" >= CASE
           WHEN ${tripOf(a)} THEN 0
           ELSE coalesce(${classThresholdOf(a)}, (pol."body"->>'microStopSeconds')::numeric)
         END
    FROM (SELECT min(o."start_time") AS "start",
                 coalesce(sum(GREATEST(0, extract(epoch FROM coalesce(o."end_time", now()) - o."start_time"))), 0)
                   AS "seconds"
            FROM "production_events" o
           WHERE ${sameOccurrence('o', a)}) occ
    ${policyAt(a)})`;
