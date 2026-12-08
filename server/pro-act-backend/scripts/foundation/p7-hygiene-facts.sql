-- Task 7.0 (P7 hygiene and flow): read-only facts, grouped by tenant code. SELECT only.
-- Run read-only from server/pro-act-backend (the owner starts the container first):
--   docker exec -e PGOPTIONS="-c default_transaction_read_only=on" -i proact-postgres psql -U postgres -d proact -v ON_ERROR_STOP=1 < scripts/foundation/p7-hygiene-facts.sql > ../../docs/foundation/p7-hygiene-facts-2026-11-30.txt
-- STOP conditions (Task 7.0 Step 6): (a), (c) or the same-crew part of (d) not empty; (h) NULL-tenant rows or
-- per-plant case duplicates. Sections written against the schema at migration 1795500200000: on a database
-- migrated past 7.1 (assets.unit_id uuid + FK) section (a) reads only the NULL-tenant and cross-tenant rows.
-- Rows whose tenant_id is NULL (legacy nullable columns) show as '(no tenant)'.
-- PRE-DEPLOY (final wave 4, P7 7.1 premise): (o1) and (o2) must be empty before a deploy; clean a plant with
-- shift-instance-cleanup.sql. (o3) (D15 follow-up) must be empty too; clean a plant with retracted-rca-cleanup.sql.
\set ON_ERROR_STOP on

\echo '== (a) STOP: assets whose unit_id is not a UUID, names no unit, names a unit of another tenant, or tenant_id NULL =='
SELECT coalesce(t.code, '(no tenant)') AS tenant_code, a.id AS asset_id, a.code AS asset_code,
       a.unit_id::text AS unit_id,
       CASE
         WHEN a.tenant_id IS NULL THEN 'tenant_id NULL'
         WHEN a.unit_id::text !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN 'not a uuid'
         WHEN u.id IS NULL THEN 'names no unit'
         ELSE 'unit of another tenant'
       END AS problem
  FROM assets a
  LEFT JOIN tenants t ON t.id = a.tenant_id
  LEFT JOIN units u ON u.id::text = a.unit_id::text
 WHERE a.unit_id IS NOT NULL
   AND (a.tenant_id IS NULL
        OR a.unit_id::text !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        OR u.id IS NULL
        OR u.tenant_id IS DISTINCT FROM a.tenant_id)
 ORDER BY 1, a.code;

\echo '== (b) retired units with shift instances and current periods starting after retired_at =='
SELECT t.code AS tenant_code, u.code AS unit_code, u.retired_at,
       (SELECT count(*) FROM shift_instances si
         WHERE si.unit_id = u.id AND si.utc_start >= u.retired_at) AS shift_instances_after,
       (SELECT count(*) FROM current_production_periods p
         WHERE p.unit_id = u.id AND p.utc_start >= u.retired_at) AS current_periods_after
  FROM units u
  JOIN tenants t ON t.id = u.tenant_id
 WHERE u.retired_at IS NOT NULL
 ORDER BY t.code, u.code;

\echo '== (c) STOP: a newer published unit calendar version ends before an older, still-open one (D-P7-2 changes those dates) =='
SELECT t.code AS tenant_code, u.code AS unit_code,
       older.version AS older_version, older.effective_from AS older_from,
       newer.version AS newer_version, newer.effective_from AS newer_from, newer.effective_to AS newer_to
  FROM calendar_versions newer
  JOIN calendar_versions older
    ON older.unit_id = newer.unit_id AND older.tenant_id = newer.tenant_id
   AND older.version < newer.version
   AND older.state = 'published' AND older.effective_to IS NULL
  JOIN units u ON u.id = newer.unit_id
  JOIN tenants t ON t.id = newer.tenant_id
 WHERE newer.unit_id IS NOT NULL AND newer.state = 'published' AND newer.effective_to IS NOT NULL
 ORDER BY t.code, u.code, newer.version;

\echo '== (d1) STOP: rotations of one crew with overlapping dates =='
SELECT t.code AS tenant_code, c.name AS crew, r1.id AS rotation_a, r2.id AS rotation_b,
       r1.effective_from AS a_from, r1.effective_to AS a_to, r2.effective_from AS b_from, r2.effective_to AS b_to
  FROM crew_rotations r1
  JOIN crew_rotations r2 ON r2.crew_id = r1.crew_id AND r2.id > r1.id
  JOIN crews c ON c.id = r1.crew_id
  JOIN tenants t ON t.id = c.tenant_id
 WHERE daterange(r1.effective_from::date, r1.effective_to::date, '[)')
       && daterange(r2.effective_from::date, r2.effective_to::date, '[)')
 ORDER BY t.code, c.name;

\echo '== (d2) rotations of two crews of one site with overlapping dates (the pattern decides whether they collide) =='
SELECT t.code AS tenant_code, s.name AS site, c1.name AS crew_a, c2.name AS crew_b, count(*) AS overlapping_pairs
  FROM crew_rotations r1
  JOIN crews c1 ON c1.id = r1.crew_id
  JOIN crews c2 ON c2.site_id = c1.site_id AND c2.id > c1.id
  JOIN crew_rotations r2 ON r2.crew_id = c2.id
  JOIN sites s ON s.id = c1.site_id
  JOIN tenants t ON t.id = c1.tenant_id
 WHERE daterange(r1.effective_from::date, r1.effective_to::date, '[)')
       && daterange(r2.effective_from::date, r2.effective_to::date, '[)')
 GROUP BY t.code, s.name, c1.name, c2.name
 ORDER BY t.code, s.name, c1.name, c2.name;

\echo '== (d3) shift instances in the next 366 days with no crew (a crew conflict leaves crew_id NULL) =='
SELECT t.code AS tenant_code, u.code AS unit_code, count(*) AS instances_without_crew
  FROM shift_instances si
  JOIN units u ON u.id = si.unit_id
  JOIN tenants t ON t.id = si.tenant_id
 WHERE si.crew_id IS NULL AND NOT si.is_excluded
   AND si.utc_start >= now() AND si.utc_start < now() + interval '366 days'
   AND EXISTS (SELECT 1 FROM crews c WHERE c.tenant_id = si.tenant_id)
 GROUP BY t.code, u.code
 ORDER BY t.code, u.code;

\echo '== (e) superseded profile versions whose successor has no approved rates; missing_planning_rate periods by unit =='
SELECT t.code AS tenant_code, u.code AS unit_code, old.id AS superseded_profile, old.version AS old_version,
       new.id AS successor_profile, new.version AS new_version,
       (SELECT count(*) FROM unit_product_rates r WHERE r.profile_id = new.id AND r.state = 'approved') AS successor_rates
  FROM production_profiles old
  JOIN production_profiles new
    ON new.unit_id = old.unit_id AND new.tenant_id = old.tenant_id
   AND new.product_id IS NOT DISTINCT FROM old.product_id AND new.operating_mode = old.operating_mode
   AND new.version > old.version AND new.effective_from = old.effective_to AND new.state = 'approved'
  JOIN units u ON u.id = old.unit_id
  JOIN tenants t ON t.id = old.tenant_id
 WHERE old.state = 'approved' AND old.effective_to IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM unit_product_rates r WHERE r.profile_id = new.id AND r.state = 'approved')
 ORDER BY t.code, u.code, old.version;

SELECT t.code AS tenant_code, u.code AS unit_code, count(*) AS missing_planning_rate_periods
  FROM current_production_periods p
  JOIN units u ON u.id = p.unit_id
  JOIN tenants t ON t.id = p.tenant_id
 WHERE p.warnings @> '[{"code":"missing_planning_rate"}]'::jsonb
 GROUP BY t.code, u.code
 ORDER BY t.code, u.code;

\echo '== (f) approved profiles by operating_mode per unit =='
SELECT t.code AS tenant_code, u.code AS unit_code, coalesce(pp.operating_mode, '(none)') AS operating_mode,
       count(*) AS approved_profiles,
       count(*) FILTER (WHERE pp.effective_to IS NULL OR pp.effective_to > now()) AS in_force
  FROM production_profiles pp
  JOIN units u ON u.id = pp.unit_id
  JOIN tenants t ON t.id = pp.tenant_id
 WHERE pp.state = 'approved'
 GROUP BY t.code, u.code, pp.operating_mode
 ORDER BY t.code, u.code, 3;

\echo '== (g) events whose reason code is inactive, not effective at the event start, or not a leaf =='
SELECT coalesce(t.code, '(no tenant)') AS tenant_code,
       count(*) FILTER (WHERE NOT rc.is_active) AS inactive,
       count(*) FILTER (WHERE rc.effective_from > e.start_time
                           OR (rc.effective_to IS NOT NULL AND rc.effective_to <= e.start_time)) AS not_effective,
       count(*) FILTER (WHERE EXISTS (SELECT 1 FROM reason_codes ch WHERE ch.parent_id = rc.id)) AS not_leaf
  FROM production_events e
  JOIN reason_codes rc ON rc.id = e.reason_code_id
  LEFT JOIN tenants t ON t.id = e.tenant_id
 WHERE e.retracted_at IS NULL
   AND (NOT rc.is_active
        OR rc.effective_from > e.start_time
        OR (rc.effective_to IS NOT NULL AND rc.effective_to <= e.start_time)
        OR EXISTS (SELECT 1 FROM reason_codes ch WHERE ch.parent_id = rc.id))
 GROUP BY 1
 ORDER BY 1;

\echo '== (h) STOP: verification_status_codes with tenant_id NULL, and codes repeated case-insensitively within a tenant =='
SELECT '(no tenant)' AS tenant_code, v.code, v.id
  FROM verification_status_codes v
 WHERE v.tenant_id IS NULL
 ORDER BY v.code;

SELECT t.code AS tenant_code, lower(v.code) AS code_lower, count(*) AS rows, string_agg(v.code, ', ') AS spellings
  FROM verification_status_codes v
  JOIN tenants t ON t.id = v.tenant_id
 GROUP BY t.code, lower(v.code)
HAVING count(*) > 1
 ORDER BY t.code, 2;

\echo '== (i) stops by schedule_class that carry a failure mode or a critical / degraded severity =='
SELECT coalesce(t.code, '(no tenant)') AS tenant_code, coalesce(e.schedule_class::text, '(none)') AS schedule_class,
       count(*) FILTER (WHERE e.failure_mode IS NOT NULL) AS with_failure_mode,
       count(*) FILTER (WHERE e.failure_severity IN ('critical', 'degraded')) AS functional_failures
  FROM production_events e
  LEFT JOIN tenants t ON t.id = e.tenant_id
 WHERE e.physical_type = 'downtime' AND e.retracted_at IS NULL
   AND (e.failure_mode IS NOT NULL OR e.failure_severity IN ('critical', 'degraded'))
 GROUP BY 1, 2
 ORDER BY 1, 2;

\echo '== (j) approved flow routes with their buffer fields =='
SELECT t.code AS tenant_code, uf.code AS from_unit, ut.code AS to_unit, r.route_role, r.buffer_name,
       r.inventory_uom, r.version, r.effective_from, r.effective_to
  FROM plant_flow_routes r
  JOIN units uf ON uf.id = r.from_unit_id
  JOIN units ut ON ut.id = r.to_unit_id
  JOIN tenants t ON t.id = r.tenant_id
 WHERE r.state = 'approved'
 ORDER BY t.code, uf.code, ut.code, r.version;

\echo '== (k) Extruder1 FEED-STARVED stops whose start equals a POLY1 or DRY1 stop start (the twins) =='
SELECT t.code AS tenant_code, ex.start_time, ex.duration_seconds, up.code AS upstream_unit, ue.id AS upstream_event
  FROM production_events ex
  JOIN units ux ON ux.id = ex.unit_id AND ux.code = 'Extruder1'
  JOIN reason_codes rc ON rc.id = ex.reason_code_id AND rc.code = 'FEED-STARVED'
  JOIN production_events ue
    ON ue.tenant_id = ex.tenant_id AND ue.start_time = ex.start_time
   AND ue.physical_type = 'downtime' AND ue.retracted_at IS NULL
  JOIN units up ON up.id = ue.unit_id AND up.code IN ('POLY1', 'DRY1')
  JOIN tenants t ON t.id = ex.tenant_id
 WHERE ex.physical_type = 'downtime' AND ex.retracted_at IS NULL
 ORDER BY t.code, ex.start_time;

\echo '== (l) units with an approved profile and current periods, with retired_at (the 7.8 backfill input) =='
SELECT t.code AS tenant_code, u.code AS unit_code, u.retired_at, u.live_from,
       (SELECT count(*) FROM current_production_periods p WHERE p.unit_id = u.id) AS current_periods
  FROM units u
  JOIN tenants t ON t.id = u.tenant_id
 WHERE EXISTS (SELECT 1 FROM production_profiles pp WHERE pp.unit_id = u.id AND pp.state = 'approved')
   AND EXISTS (SELECT 1 FROM current_production_periods p WHERE p.unit_id = u.id)
 ORDER BY t.code, u.code;

\echo '== (m) views and rules that depend on assets.unit_id (expect none) =='
SELECT DISTINCT dv.relname AS dependent_view, rw.rulename
  FROM pg_depend d
  JOIN pg_rewrite rw ON rw.oid = d.objid
  JOIN pg_class dv ON dv.oid = rw.ev_class
  JOIN pg_class src ON src.oid = d.refobjid AND src.relname = 'assets'
  JOIN pg_attribute att ON att.attrelid = src.oid AND att.attnum = d.refobjsubid AND att.attname = 'unit_id'
 WHERE d.classid = 'pg_rewrite'::regclass AND dv.oid <> src.oid
 ORDER BY 1;

\echo '== (n) POLY1 and DRY1 slowdowns and fractional downtime, 1-14 Nov 2026 (count and seconds per UTC day) =='
SELECT t.code AS tenant_code, u.code AS unit_code, (e.start_time AT TIME ZONE 'UTC')::date AS utc_day,
       count(*) FILTER (WHERE e.physical_type = 'slowdown') AS slowdowns,
       coalesce(sum(e.duration_seconds) FILTER (WHERE e.physical_type = 'slowdown'), 0) AS slowdown_seconds,
       count(*) FILTER (WHERE e.physical_type = 'downtime' AND e.impact_fraction < 1) AS fractional_downtime,
       coalesce(sum(e.duration_seconds) FILTER (WHERE e.physical_type = 'downtime' AND e.impact_fraction < 1), 0)
         AS fractional_downtime_seconds
  FROM production_events e
  JOIN units u ON u.id = e.unit_id AND u.code IN ('POLY1', 'DRY1')
  JOIN tenants t ON t.id = e.tenant_id
 WHERE e.retracted_at IS NULL
   AND e.start_time >= '2026-11-01T00:00:00Z' AND e.start_time < '2026-11-15T00:00:00Z'
   AND (e.physical_type = 'slowdown' OR (e.physical_type = 'downtime' AND e.impact_fraction < 1))
 GROUP BY t.code, u.code, 3
 ORDER BY t.code, u.code, 3;

\echo '== (o1) PRE-DEPLOY: shift instances starting at or after their unit''s retirement (expect none) =='
SELECT t.code AS tenant_code, u.code AS unit_code, u.retired_at, count(*) AS instances,
       min(si.local_date) AS first_date, max(si.local_date) AS last_date,
       count(*) FILTER (WHERE EXISTS (SELECT 1 FROM production_periods p WHERE p.shift_instance_id = si.id))
         AS with_periods,
       count(*) FILTER (WHERE EXISTS (SELECT 1 FROM plan_periods pp WHERE pp.shift_instance_id = si.id))
         AS with_plan_periods
  FROM shift_instances si
  JOIN units u ON u.id = si.unit_id AND u.retired_at IS NOT NULL
  JOIN tenants t ON t.id = si.tenant_id
 WHERE si.utc_start >= u.retired_at
 GROUP BY t.code, u.code, u.retired_at
 ORDER BY t.code, u.code;

\echo '== (o2) PRE-DEPLOY: shift instances whose crew no rotation puts on that shift that day (expect none) =='
-- cycle[(local_date - anchorDate) mod length] of the crew's rotation in force at the date (domain crew-rotation.ts)
SELECT t.code AS tenant_code, u.code AS unit_code, si.shift_name, c.name AS crew,
       count(*) FILTER (WHERE r.id IS NULL) AS no_rotation_in_force,
       count(*) FILTER (WHERE r.id IS NOT NULL) AS rotation_names_another_shift,
       min(si.local_date) AS first_date, max(si.local_date) AS last_date,
       count(*) FILTER (WHERE EXISTS (SELECT 1 FROM production_periods p WHERE p.shift_instance_id = si.id))
         AS with_periods,
       count(*) FILTER (WHERE EXISTS (SELECT 1 FROM plan_periods pp WHERE pp.shift_instance_id = si.id))
         AS with_plan_periods
  FROM shift_instances si
  JOIN units u ON u.id = si.unit_id
  JOIN tenants t ON t.id = si.tenant_id
  JOIN crews c ON c.id = si.crew_id
  LEFT JOIN crew_rotations r
    ON r.crew_id = si.crew_id AND r.effective_from <= si.local_date
   AND (r.effective_to IS NULL OR r.effective_to > si.local_date)
 WHERE r.id IS NULL
    OR (r.pattern->'cycle'->>(((si.local_date - (r.pattern->>'anchorDate')::date)
          % jsonb_array_length(r.pattern->'cycle') + jsonb_array_length(r.pattern->'cycle'))
          % jsonb_array_length(r.pattern->'cycle'))) IS DISTINCT FROM si.shift_name
 GROUP BY t.code, u.code, si.shift_name, c.name
 ORDER BY t.code, u.code, si.shift_name, c.name;

\echo '== (o3) PRE-DEPLOY: open RCA recommendations of a retracted event, retracted before the D15 withdrawal (expect none) =='
-- the app withdraws them on EventRetracted (trigger-withdrawal.ts retractedOpen: state open, outcome recommended)
SELECT coalesce(t.code, '(no tenant)') AS tenant_code, te.outcome, count(*) AS open_evaluations,
       count(DISTINCT te.event_id) AS events, count(*) FILTER (WHERE te.provisional) AS provisional,
       min(e.retracted_at) AS first_retracted_at, max(e.retracted_at) AS last_retracted_at
  FROM rca_trigger_evaluations te
  JOIN production_events e ON e.id = te.event_id AND e.retracted_at IS NOT NULL
  LEFT JOIN tenants t ON t.id = te.tenant_id
 WHERE te.state = 'open'
 GROUP BY 1, te.outcome
 ORDER BY 1, te.outcome;
