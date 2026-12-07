-- Task 4.0 (P4 start): read-only cadence facts. SELECT only; nothing here changes the setup.
-- (a) runs for every tenant (the 4.2a cadence backfill runs for all, A12); (b)-(f) for HDPE-TRAIN.
-- Run read-only from server/pro-act-backend (the owner or controller runs it; lanes have no database access):
--   docker exec -e PGOPTIONS="-c default_transaction_read_only=on" -i proact-postgres psql -U postgres -d proact \
--     -v ON_ERROR_STOP=1 < scripts/foundation/cadence-facts.sql > ../../docs/foundation/cadence-facts-2026-11-29.txt
\set ON_ERROR_STOP on
\set tenant_code 'HDPE-TRAIN'

\echo '== (a) approved loss_accounting versions, every tenant (unit_code null = plant-wide) =='
SELECT t.code AS tenant_code, u.code AS unit_code, p.version,
       p.effective_from, p.effective_to,
       p.body ->> 'lossBasis' AS loss_basis,
       p.body ->> 'grain' AS grain,
       p.body ->> 'accountingUnitId' AS accounting_unit_id,
       au.code AS accounting_unit_code
  FROM accounting_policies p
  JOIN tenants t ON t.id = p.tenant_id
  LEFT JOIN units u ON u.id = p.unit_id
  LEFT JOIN units au ON au.id::text = p.body ->> 'accountingUnitId'
 WHERE p.policy_kind = 'loss_accounting'
   AND p.approved_at IS NOT NULL
 ORDER BY t.code, u.code NULLS FIRST, p.version;

\echo '== (b) published calendar versions written by the loss_accounting daily switch =='
SELECT cv.version, s.name AS site_name, u.code AS unit_code,
       cv.effective_from, cv.effective_to, cv.operational_day_start, cv.published_at
  FROM calendar_versions cv
  JOIN tenants t ON t.id = cv.tenant_id
  JOIN sites s ON s.id = cv.site_id
  LEFT JOIN units u ON u.id = cv.unit_id
 WHERE t.code = :'tenant_code'
   AND cv.state = 'published'
   AND cv.republish_reason = 'loss_accounting daily calendar'
 ORDER BY s.name, u.code NULLS FIRST, cv.version;

\echo '== (c1) periods per unit by the grain rule (utc_end - utc_start >= 23 h = day period) =='
SELECT u.code AS unit_code,
       (pp.utc_end - pp.utc_start >= interval '23 hours') AS day_period,
       count(*) AS periods,
       min(pp.local_date) AS first_local_date,
       max(pp.local_date) AS last_local_date
  FROM production_periods pp
  JOIN tenants t ON t.id = pp.tenant_id
  JOIN units u ON u.id = pp.unit_id
 WHERE t.code = :'tenant_code'
 GROUP BY u.code, day_period
 ORDER BY u.code, day_period;

\echo '== (c2) local dates where the grain rule result changes, per unit =='
WITH per_date AS (
  SELECT pp.unit_id, pp.local_date,
         bool_or(pp.utc_end - pp.utc_start >= interval '23 hours') AS day_period
    FROM production_periods pp
    JOIN tenants t ON t.id = pp.tenant_id
   WHERE t.code = :'tenant_code'
   GROUP BY pp.unit_id, pp.local_date
), ordered AS (
  SELECT unit_id, local_date, day_period,
         lag(day_period) OVER (PARTITION BY unit_id ORDER BY local_date) AS previous_day_period
    FROM per_date
)
SELECT u.code AS unit_code, o.local_date, o.previous_day_period, o.day_period
  FROM ordered o
  JOIN units u ON u.id = o.unit_id
 WHERE o.previous_day_period IS DISTINCT FROM o.day_period
   AND o.previous_day_period IS NOT NULL
 ORDER BY u.code, o.local_date;

\echo '== (d) (unit, local_date, shift_name) with more than one shift instance piece =='
SELECT count(*) AS split_shift_keys
  FROM (
    SELECT si.unit_id, si.local_date, si.shift_name
      FROM shift_instances si
      JOIN tenants t ON t.id = si.tenant_id
     WHERE t.code = :'tenant_code'
     GROUP BY si.unit_id, si.local_date, si.shift_name
    HAVING count(*) > 1
  ) k;

\echo '== (e) declared production_loss events per unit: total, window = a period, midpoint date <> start date, with a connection =='
SELECT u.code AS unit_code,
       count(*) AS declared_events,
       count(*) FILTER (WHERE EXISTS (
         SELECT 1 FROM production_periods pp
          WHERE pp.unit_id = e.unit_id AND pp.utc_start = e.start_time AND pp.utc_end = e.end_time
       )) AS window_equals_period,
       count(*) FILTER (WHERE e.end_time IS NOT NULL
         AND plant_operational_date(e.tenant_id, e.start_time + (e.end_time - e.start_time) / 2)
             IS DISTINCT FROM plant_operational_date(e.tenant_id, e.start_time)) AS midpoint_date_differs,
       count(*) FILTER (WHERE e.source_connection_id IS NOT NULL) AS with_connection
  FROM production_events e
  JOIN tenants t ON t.id = e.tenant_id
  JOIN units u ON u.id = e.unit_id
 WHERE t.code = :'tenant_code'
   AND e.physical_type = 'production_loss'
   AND e.declared_figures IS NOT NULL
 GROUP BY u.code
 ORDER BY u.code;

\echo '== (f) open (draft / in_review) accounting revisions on periods of 23 h or more =='
SELECT u.code AS unit_code, pp.local_date, ar.revision, ar.lifecycle
  FROM accounting_revisions ar
  JOIN production_periods pp ON pp.id = ar.period_id
  JOIN tenants t ON t.id = ar.tenant_id
  JOIN units u ON u.id = pp.unit_id
 WHERE t.code = :'tenant_code'
   AND ar.lifecycle IN ('draft', 'in_review')
   AND pp.utc_end - pp.utc_start >= interval '23 hours'
 ORDER BY u.code, pp.local_date;

\echo '== (g) backfill preview (Step 6, D-P4-2, A12): units the 4.2a backfill gives cadence rows, legacy rule (lossBasisForUnit), every tenant =='
\echo '   accountingUnitId; else a unit-scoped version''s own unit; else every unit with a period on or after the version''s operational date'
WITH versions AS (
  SELECT p.id, p.tenant_id, p.unit_id, p.version, p.effective_from,
         p.body ->> 'lossBasis' AS loss_basis,
         NULLIF(p.body ->> 'accountingUnitId', '') AS accounting_unit_id
    FROM accounting_policies p
   WHERE p.policy_kind = 'loss_accounting'
     AND p.approved_at IS NOT NULL
), targets AS (
  SELECT v.id, v.accounting_unit_id::uuid AS unit_id, 'accountingUnitId' AS rule
    FROM versions v WHERE v.accounting_unit_id IS NOT NULL
  UNION ALL
  SELECT v.id, v.unit_id, 'unit-scoped version' AS rule
    FROM versions v WHERE v.accounting_unit_id IS NULL AND v.unit_id IS NOT NULL
  UNION ALL
  SELECT DISTINCT v.id, pp.unit_id, 'plant-wide, units with a period on or after its date' AS rule
    FROM versions v
    JOIN production_periods pp ON pp.tenant_id = v.tenant_id
     AND pp.local_date >= plant_operational_date(v.tenant_id, v.effective_from)
   WHERE v.accounting_unit_id IS NULL AND v.unit_id IS NULL
)
SELECT t.code AS tenant_code, v.version, v.loss_basis, tg.rule, u.code AS unit_code
  FROM targets tg
  JOIN versions v ON v.id = tg.id
  JOIN tenants t ON t.id = v.tenant_id
  LEFT JOIN units u ON u.id = tg.unit_id
 ORDER BY t.code, v.version, u.code;

\echo '== (g2) backfill preview counts per tenant =='
SELECT t.code AS tenant_code, count(*) AS approved_versions,
       count(*) FILTER (WHERE p.body ->> 'lossBasis' = 'declared') AS declared_versions,
       count(*) FILTER (WHERE NULLIF(p.body ->> 'accountingUnitId', '') IS NOT NULL) AS with_accounting_unit,
       count(*) FILTER (WHERE p.unit_id IS NULL AND NULLIF(p.body ->> 'accountingUnitId', '') IS NULL) AS plant_wide_without_unit
  FROM accounting_policies p
  JOIN tenants t ON t.id = p.tenant_id
 WHERE p.policy_kind = 'loss_accounting'
   AND p.approved_at IS NOT NULL
 GROUP BY t.code
 ORDER BY t.code;
