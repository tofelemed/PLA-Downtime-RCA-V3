-- Task 5.0 (P5 start): read-only accounting facts. SELECT only; nothing here changes the setup.
-- Every item runs for every tenant; HDPE-TRAIN is the one the P5 tasks size against.
-- Run read-only from server/pro-act-backend (the owner or controller runs it; lanes have no database access):
--   docker exec -e PGOPTIONS="-c default_transaction_read_only=on" -i proact-postgres psql -U postgres -d proact \
--     -v ON_ERROR_STOP=1 < scripts/foundation/accounting-facts.sql > ../../docs/foundation/accounting-facts-2026-11-29.txt
-- If (b) returns rows, STOP: the 5.2 constraint would refuse that data; the owner decides which plan to retire.
\set ON_ERROR_STOP on

\echo '== (a) oee_policy versions: transitionAllowanceInPlan, scope, version, approval =='
SELECT t.code AS tenant_code, u.code AS unit_code, p.scope_key, p.version,
       p.body ->> 'transitionAllowanceInPlan' AS transition_allowance_in_plan,
       p.effective_from, p.effective_to, p.approved_by, p.approved_at, p.rejected_at
  FROM accounting_policies p
  JOIN tenants t ON t.id = p.tenant_id
  LEFT JOIN units u ON u.id = p.unit_id
 WHERE p.policy_kind = 'oee_policy'
 ORDER BY t.code, u.code NULLS FIRST, p.scope_key, p.version;

\echo '== (b) overlapping approved sequential plan slices of one scenario and unit (5.2 constraint refuses these) =='
SELECT t.code AS tenant_code, u.code AS unit_code, a.scenario_id,
       a.id AS slice_a, pa.code AS product_a, a.active_from AS a_from, a.active_to AS a_to,
       b.id AS slice_b, pb.code AS product_b, b.active_from AS b_from, b.active_to AS b_to
  FROM plan_product_slices a
  JOIN plan_product_slices b
    ON b.tenant_id = a.tenant_id AND b.scenario_id = a.scenario_id AND b.unit_id = a.unit_id
   AND b.id > a.id
   AND tstzrange(a.active_from, a.active_to, '[)') && tstzrange(b.active_from, b.active_to, '[)')
  JOIN tenants t ON t.id = a.tenant_id
  JOIN units u ON u.id = a.unit_id
  LEFT JOIN products pa ON pa.id = a.product_id
  LEFT JOIN products pb ON pb.id = b.product_id
 WHERE a.is_approved AND b.is_approved
   AND a.stream = 'sequential' AND b.stream = 'sequential'
 ORDER BY t.code, u.code, a.active_from;

\echo '== (c) organisation products (tenant_id IS NULL) referenced per plant, by referrer =='
WITH org_refs AS (
  SELECT tenant_id, product_id, 'production_profile' AS referrer FROM production_profiles
  UNION ALL
  SELECT tenant_id, product_id, 'plan_slice' FROM plan_product_slices
  UNION ALL
  SELECT tenant_id, from_product_id, 'transition_standard_from' FROM transition_standards
  UNION ALL
  SELECT tenant_id, to_product_id, 'transition_standard_to' FROM transition_standards
  UNION ALL
  SELECT r.tenant_id, pp.product_id, 'valuation_rate'
    FROM valuation_rates r JOIN production_profiles pp ON pp.id = r.profile_id
  UNION ALL
  SELECT tenant_id, from_product_id, 'grade_transition_from' FROM production_events
   WHERE physical_type = 'grade_transition'
  UNION ALL
  SELECT tenant_id, to_product_id, 'grade_transition_to' FROM production_events
   WHERE physical_type = 'grade_transition'
)
SELECT t.code AS tenant_code, p.code AS product_code, r.referrer, count(*) AS references
  FROM org_refs r
  JOIN products p ON p.id = r.product_id AND p.tenant_id IS NULL
  JOIN tenants t ON t.id = r.tenant_id
 GROUP BY t.code, p.code, r.referrer
 ORDER BY t.code, p.code, r.referrer;

\echo '== (d1) units with an approved production profile, per tenant (5.7a backfill input) =='
SELECT t.code AS tenant_code, u.code AS unit_code, count(*) AS approved_profiles
  FROM production_profiles pp
  JOIN tenants t ON t.id = pp.tenant_id
  JOIN units u ON u.id = pp.unit_id
 WHERE pp.approved_at IS NOT NULL
 GROUP BY t.code, u.code
 ORDER BY t.code, u.code;

\echo '== (d2) approved feed routes in force now, per tenant (5.7a backfill input) =='
SELECT t.code AS tenant_code, fu.code AS from_unit, tu.code AS to_unit, r.version,
       r.effective_from, r.effective_to
  FROM plant_flow_routes r
  JOIN tenants t ON t.id = r.tenant_id
  JOIN units fu ON fu.id = r.from_unit_id
  JOIN units tu ON tu.id = r.to_unit_id
 WHERE r.route_role = 'feed'
   AND r.approved_at IS NOT NULL
   AND r.effective_from <= now()
   AND (r.effective_to IS NULL OR r.effective_to > now())
 ORDER BY t.code, fu.code, tu.code;

\echo '== (e1) events with declared_figures whose uom is missing or not t =='
SELECT t.code AS tenant_code, u.code AS unit_code,
       coalesce(e.declared_figures ->> 'uom', '<missing>') AS declared_uom, count(*) AS events
  FROM production_events e
  JOIN tenants t ON t.id = e.tenant_id
  LEFT JOIN units u ON u.id = e.unit_id
 WHERE e.declared_figures IS NOT NULL
   AND coalesce(lower(btrim(e.declared_figures ->> 'uom')), '') <> 't'
 GROUP BY t.code, u.code, declared_uom
 ORDER BY t.code, u.code, declared_uom;

\echo '== (e2) distinct event quantity_uom values =='
SELECT t.code AS tenant_code, coalesce(e.quantity_uom, '<null>') AS quantity_uom, count(*) AS events
  FROM production_events e
  JOIN tenants t ON t.id = e.tenant_id
 GROUP BY t.code, e.quantity_uom
 ORDER BY t.code, quantity_uom;

\echo '== (e3) distinct transition standard offgrade_uom values =='
SELECT t.code AS tenant_code, coalesce(s.offgrade_uom, '<null>') AS offgrade_uom, count(*) AS standards
  FROM transition_standards s
  JOIN tenants t ON t.id = s.tenant_id
 GROUP BY t.code, s.offgrade_uom
 ORDER BY t.code, offgrade_uom;

\echo '== (f) stops by oee_component and coding_state, per unit =='
SELECT t.code AS tenant_code, u.code AS unit_code, e.oee_component, e.coding_state, count(*) AS stops
  FROM production_events e
  JOIN tenants t ON t.id = e.tenant_id
  LEFT JOIN units u ON u.id = e.unit_id
 WHERE e.physical_type = 'downtime'
 GROUP BY t.code, u.code, e.oee_component, e.coding_state
 ORDER BY t.code, u.code, e.oee_component, e.coding_state;

\echo '== (g) per unit, derate segments where active slowdowns / fractional stops sum above 1 =='
WITH derates AS (
  SELECT e.tenant_id, e.unit_id, e.start_time, coalesce(e.end_time, now()) AS end_time,
         CASE WHEN e.impact_mode = 'fractional' THEN coalesce(e.impact_fraction, 0) ELSE 1 END AS fraction
    FROM production_events e
   WHERE e.retracted_at IS NULL
     AND e.superseded_by_event_id IS NULL
     AND (e.physical_type = 'slowdown' OR (e.physical_type = 'downtime' AND e.impact_mode = 'fractional'))
), cuts AS (
  SELECT tenant_id, unit_id, start_time AS at FROM derates
  UNION
  SELECT tenant_id, unit_id, end_time FROM derates
), segments AS (
  SELECT tenant_id, unit_id, at AS seg_from,
         lead(at) OVER (PARTITION BY tenant_id, unit_id ORDER BY at) AS seg_to
    FROM cuts
), loaded AS (
  SELECT s.tenant_id, s.unit_id, s.seg_from, s.seg_to, count(*) AS derates, sum(d.fraction) AS fraction_sum
    FROM segments s
    JOIN derates d ON d.tenant_id = s.tenant_id AND d.unit_id = s.unit_id
     AND d.start_time < s.seg_to AND d.end_time > s.seg_from
   WHERE s.seg_to IS NOT NULL
   GROUP BY s.tenant_id, s.unit_id, s.seg_from, s.seg_to
)
SELECT t.code AS tenant_code, u.code AS unit_code, count(*) AS segments_over_one,
       max(l.fraction_sum) AS max_fraction_sum, max(l.derates) AS max_active_derates
  FROM loaded l
  JOIN tenants t ON t.id = l.tenant_id
  LEFT JOIN units u ON u.id = l.unit_id
 WHERE l.derates > 1 AND l.fraction_sum > 1
 GROUP BY t.code, u.code
 ORDER BY t.code, u.code;

\echo '== (h) events whose stored reason_weights do not sum to 1 =='
SELECT t.code AS tenant_code, u.code AS unit_code, e.id AS event_id,
       jsonb_array_length(e.reason_weights) AS entries,
       (SELECT sum((w ->> 'weight')::numeric) FROM jsonb_array_elements(e.reason_weights) w) AS weight_sum
  FROM production_events e
  JOIN tenants t ON t.id = e.tenant_id
  LEFT JOIN units u ON u.id = e.unit_id
 WHERE jsonb_typeof(e.reason_weights) = 'array'
   AND jsonb_array_length(e.reason_weights) > 0
   AND (SELECT sum((w ->> 'weight')::numeric) FROM jsonb_array_elements(e.reason_weights) w) <> 1
 ORDER BY t.code, u.code, e.id;

\echo '== (i) signals with more than 50 000 samples in one current period =='
SELECT t.code AS tenant_code, u.code AS unit_code, s.name AS signal_name,
       p.local_date, p.shift_name, count(*) AS samples
  FROM current_production_periods p
  JOIN signals s ON s.tenant_id = p.tenant_id AND s.unit_id = p.unit_id
  JOIN measurement_samples m
    ON m.tenant_id = s.tenant_id AND m.signal_id = s.id
   AND m.observed_at >= p.utc_start AND m.observed_at < p.utc_end
  JOIN tenants t ON t.id = p.tenant_id
  JOIN units u ON u.id = p.unit_id
 GROUP BY t.code, u.code, s.name, p.id, p.local_date, p.shift_name
HAVING count(*) > 50000
 ORDER BY t.code, u.code, samples DESC;

\echo '== (j1) period_product_slices with quantity_uom IS NULL, per unit (sizes 5.4 null-tolerant sites) =='
SELECT t.code AS tenant_code, u.code AS unit_code,
       count(*) FILTER (WHERE s.quantity_uom IS NULL) AS null_uom_slices, count(*) AS slices
  FROM period_product_slices s
  JOIN production_periods p ON p.id = s.period_id
  JOIN tenants t ON t.id = p.tenant_id
  JOIN units u ON u.id = p.unit_id
 GROUP BY t.code, u.code
 ORDER BY t.code, u.code;

\echo '== (j2) actuals_results with uom IS NULL, per unit =='
SELECT t.code AS tenant_code, u.code AS unit_code,
       count(*) FILTER (WHERE r.uom IS NULL) AS null_uom_results, count(*) AS results
  FROM actuals_results r
  JOIN production_periods p ON p.id = r.period_id
  JOIN tenants t ON t.id = p.tenant_id
  JOIN units u ON u.id = p.unit_id
 GROUP BY t.code, u.code
 ORDER BY t.code, u.code;

\echo '== (k) stops coded explicitly with oee_component none (5.6 flags oee_component_ignored, O4) =='
SELECT t.code AS tenant_code, u.code AS unit_code,
       count(*) FILTER (WHERE e.reason_code_id IS NOT NULL) AS with_reason_code,
       count(*) FILTER (WHERE jsonb_typeof(e.reason_weights) = 'array'
                          AND jsonb_array_length(e.reason_weights) > 0) AS with_reason_weights,
       count(*) FILTER (WHERE e.classification_basis ? 'oeeComponent') AS with_oee_basis,
       count(*) AS coded_none_stops
  FROM production_events e
  JOIN tenants t ON t.id = e.tenant_id
  LEFT JOIN units u ON u.id = e.unit_id
 WHERE e.physical_type = 'downtime'
   AND e.oee_component = 'none'
   AND (e.reason_code_id IS NOT NULL
        OR (jsonb_typeof(e.reason_weights) = 'array' AND jsonb_array_length(e.reason_weights) > 0)
        OR e.classification_basis ? 'oeeComponent')
 GROUP BY t.code, u.code
 ORDER BY t.code, u.code;
