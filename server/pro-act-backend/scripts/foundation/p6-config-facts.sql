-- Task 6.0 (P6, lane D): read-only configuration facts, grouped by tenant code. SELECT only.
-- PRE-6.5 ONLY: a historic record of the 6.0 data check. It reads tables and columns P6 drops (6.4a-6.7a:
-- failure_code_groups, loss_category_defs, units.unit_of_measure, impact_codes cost columns, feature_flags),
-- so it errors on a database migrated past 6.4b. Do not run it after the P6 migrations.
-- The STOP conditions of Task 6.0 Step 7 read sections 1, 2 and 7 (see docs/foundation/08_PHASE_LOG.md, "P6 start (lane D)").
-- Run read-only from server/pro-act-backend (the owner starts the container first):
--   docker exec -e PGOPTIONS="-c default_transaction_read_only=on" -i proact-postgres psql -U postgres -d proact -v ON_ERROR_STOP=1 < scripts/foundation/p6-config-facts.sql > ../../docs/foundation/p6-config-facts.txt
-- Rows whose tenant_id is NULL (legacy nullable columns) show as '(no tenant)'.
\set ON_ERROR_STOP on

\echo '== 1. accounting_policies per tenant and policy_kind =='
SELECT t.code AS tenant_code, p.policy_kind,
       count(*) AS total,
       count(*) FILTER (WHERE p.approved_at IS NOT NULL AND p.approved_by IS NOT NULL) AS approved_signed,
       count(*) FILTER (WHERE p.approved_at IS NOT NULL AND p.approved_by IS NULL) AS approved_unsigned,
       count(*) FILTER (WHERE p.approved_at IS NULL AND p.rejected_at IS NULL) AS pending,
       count(*) FILTER (WHERE p.rejected_at IS NOT NULL) AS rejected,
       count(*) FILTER (WHERE p.effective_from = '1970-01-01T00:00:00Z'::timestamptz) AS effective_1970
  FROM accounting_policies p
  JOIN tenants t ON t.id = p.tenant_id
 GROUP BY t.code, p.policy_kind
 ORDER BY t.code, p.policy_kind;

\echo '== 1a. STOP (a): pending (unapproved, unrejected) rows of oee_policy, reconciliation_tolerance, coverage_gate, rca_policy =='
SELECT t.code AS tenant_code, p.policy_kind, p.unit_id, p.version, p.effective_from, p.created_at
  FROM accounting_policies p
  JOIN tenants t ON t.id = p.tenant_id
 WHERE p.approved_at IS NULL AND p.rejected_at IS NULL
   AND p.policy_kind IN ('oee_policy', 'reconciliation_tolerance', 'coverage_gate', 'rca_policy')
 ORDER BY t.code, p.policy_kind, p.version;

\echo '== 2. STOP (c): (tenant, kind) pairs with no tenant-wide (unit_id IS NULL) row of the kind (the PolicySeedBackfill predicate) =='
SELECT t.code AS tenant_code, k.kind
  FROM tenants t
 CROSS JOIN unnest(enum_range(NULL::accounting_policy_kind)) AS k(kind)
 WHERE NOT EXISTS (SELECT 1 FROM accounting_policies p
                    WHERE p.tenant_id = t.id AND p.policy_kind = k.kind AND p.unit_id IS NULL)
 ORDER BY t.code, k.kind;

\echo '== 2a. missing tenant-wide pair count =='
SELECT count(*) AS missing_pairs
  FROM tenants t
 CROSS JOIN unnest(enum_range(NULL::accounting_policy_kind)) AS k(kind)
 WHERE NOT EXISTS (SELECT 1 FROM accounting_policies p
                    WHERE p.tenant_id = t.id AND p.policy_kind = k.kind AND p.unit_id IS NULL);

\echo '== 3. policy bodies holding a field P6 removes (top-level key) =='
SELECT t.code AS tenant_code, p.policy_kind, f.field, count(*) AS rows_holding
  FROM accounting_policies p
  JOIN tenants t ON t.id = p.tenant_id
 CROSS JOIN unnest(ARRAY['maxUnknownShare', 'idealTimeWeighting', 'reconciledOeeTileEnabled',
                         'streamCombinationRule', 'cadenceSeconds']) AS f(field)
 WHERE p.body ? f.field
 GROUP BY t.code, p.policy_kind, f.field
 ORDER BY t.code, p.policy_kind, f.field;

\echo '== 4. feature_flags by key and enabled =='
SELECT t.code AS tenant_code, ff.key, ff.enabled, count(*) AS rows
  FROM feature_flags ff
  JOIN tenants t ON t.id = ff.tenant_id
 GROUP BY t.code, ff.key, ff.enabled
 ORDER BY t.code, ff.key, ff.enabled;

\echo '== 5. impact_codes with a cost field =='
SELECT coalesce(t.code, '(no tenant)') AS tenant_code,
       count(*) AS total,
       count(*) FILTER (WHERE ic.cost_per_unit IS NOT NULL) AS with_cost_per_unit,
       count(*) FILTER (WHERE ic.cost_per_hour IS NOT NULL) AS with_cost_per_hour,
       count(*) FILTER (WHERE ic.cost_basis IS NOT NULL) AS with_cost_basis,
       count(*) FILTER (WHERE ic.cost_per_unit IS NOT NULL OR ic.cost_per_hour IS NOT NULL
                          OR ic.cost_basis IS NOT NULL) AS with_any_cost
  FROM impact_codes ic
  LEFT JOIN tenants t ON t.id = ic.tenant_id
 GROUP BY t.code
 ORDER BY t.code;

\echo '== 6. code_mapping_rules by rule_kind =='
SELECT t.code AS tenant_code, r.rule_kind, count(*) AS rows
  FROM code_mapping_rules r
  JOIN tenants t ON t.id = r.tenant_id
 GROUP BY t.code, r.rule_kind
 ORDER BY t.code, r.rule_kind;

\echo '== 7. oee_codes rows; STOP (b): production_events and event_coding with a non-null oee_code_id =='
SELECT coalesce(t.code, '(no tenant)') AS tenant_code, count(*) AS oee_codes
  FROM oee_codes oc
  LEFT JOIN tenants t ON t.id = oc.tenant_id
 GROUP BY t.code
 ORDER BY t.code;

SELECT coalesce(t.code, '(no tenant)') AS tenant_code, count(*) AS production_events_with_oee_code
  FROM production_events pe
  LEFT JOIN tenants t ON t.id = pe.tenant_id
 WHERE pe.oee_code_id IS NOT NULL
 GROUP BY t.code
 ORDER BY t.code;

SELECT t.code AS tenant_code, count(*) AS event_coding_with_oee_code
  FROM event_coding ec
  JOIN tenants t ON t.id = ec.tenant_id
 WHERE ec.oee_code_id IS NOT NULL
 GROUP BY t.code
 ORDER BY t.code;

SELECT (SELECT count(*) FROM production_events WHERE oee_code_id IS NOT NULL) AS production_events_total,
       (SELECT count(*) FROM event_coding WHERE oee_code_id IS NOT NULL) AS event_coding_total;

\echo '== 8. code_versions by library =='
SELECT t.code AS tenant_code, cv.library, count(*) AS rows
  FROM code_versions cv
  JOIN tenants t ON t.id = cv.tenant_id
 GROUP BY t.code, cv.library
 ORDER BY t.code, cv.library;

\echo '== 9. loss_category_defs and failure_code_groups rows; loss_lines with a loss_category_def_id =='
SELECT t.code AS tenant_code,
       (SELECT count(*) FROM loss_category_defs d WHERE d.tenant_id = t.id) AS loss_category_defs,
       (SELECT count(*) FROM failure_code_groups g WHERE g.tenant_id = t.id) AS failure_code_groups,
       (SELECT count(*) FROM loss_lines l
         WHERE l.tenant_id = t.id AND l.loss_category_def_id IS NOT NULL) AS loss_lines_with_category_def
  FROM tenants t
 ORDER BY t.code;

\echo '== 10. rules by kind and state; rule_versions and rule_runs of the kinds status_derivation / validation (6.4a deletes them first) =='
SELECT t.code AS tenant_code, r.kind, r.state, count(*) AS rules
  FROM rules r
  JOIN tenants t ON t.id = r.tenant_id
 GROUP BY t.code, r.kind, r.state
 ORDER BY t.code, r.kind, r.state;

SELECT t.code AS tenant_code, r.kind,
       count(DISTINCT r.id) AS rules,
       (SELECT count(*) FROM rule_versions v JOIN rules r2 ON r2.id = v.rule_id
         WHERE r2.tenant_id = t.id AND r2.kind = r.kind) AS rule_versions,
       (SELECT count(*) FROM rule_runs rr JOIN rules r3 ON r3.id = rr.rule_id
         WHERE r3.tenant_id = t.id AND r3.kind = r.kind) AS rule_runs
  FROM rules r
  JOIN tenants t ON t.id = r.tenant_id
 WHERE r.kind IN ('status_derivation', 'validation')
 GROUP BY t.id, t.code, r.kind
 ORDER BY t.code, r.kind;

\echo '== 11. units with a legacy field =='
SELECT t.code AS tenant_code,
       count(*) AS units,
       count(*) FILTER (WHERE u.capacity IS NOT NULL) AS with_capacity,
       count(*) FILTER (WHERE u.ideal_cycle_time IS NOT NULL) AS with_ideal_cycle_time,
       count(*) FILTER (WHERE u.unit_of_measure IS NOT NULL) AS with_unit_of_measure
  FROM units u
  JOIN tenants t ON t.id = u.tenant_id
 GROUP BY t.code
 ORDER BY t.code;

\echo '== 12. products with a legacy field =='
SELECT coalesce(t.code, '(no tenant)') AS tenant_code,
       count(*) AS products,
       count(*) FILTER (WHERE pr.uom IS NOT NULL) AS with_uom,
       count(*) FILTER (WHERE pr.standard_rate IS NOT NULL) AS with_standard_rate
  FROM products pr
  LEFT JOIN tenants t ON t.id = pr.tenant_id
 GROUP BY t.code
 ORDER BY t.code;

\echo '== 13. signals with cadence_seconds =='
SELECT t.code AS tenant_code,
       count(*) AS signals,
       count(*) FILTER (WHERE s.cadence_seconds IS NOT NULL) AS with_cadence_seconds
  FROM signals s
  JOIN tenants t ON t.id = s.tenant_id
 GROUP BY t.code
 ORDER BY t.code;

\echo '== 14. plant_flow_routes with yield_factor <> 1 =='
SELECT t.code AS tenant_code,
       count(*) AS routes,
       count(*) FILTER (WHERE r.yield_factor <> 1) AS yield_not_one
  FROM plant_flow_routes r
  JOIN tenants t ON t.id = r.tenant_id
 GROUP BY t.code
 ORDER BY t.code;

\echo '== 15. tenants without a default site =='
SELECT t.code AS tenant_code
  FROM tenants t
 WHERE NOT EXISTS (SELECT 1 FROM sites s WHERE s.tenant_id = t.id AND s.is_default)
 ORDER BY t.code;
