-- Task 0.3 (F0 step 1): read-only time facts of the HDPE-TRAIN plant, as stored (wrong 3 x 8 h calendar
-- and 00:00 day cut included; nothing here corrects the setup, Task 4.11 does). SELECT only.
-- Task 1.5 reads the T06 count and the seconds-less exclusion count (A04).
-- Run on the throwaway restore only (BASELINE_RUNBOOK.md):
--   docker exec -i proact-test-postgres psql -U postgres -d proact_baseline < scripts/foundation/time-facts.sql
-- Policies are listed by the engine's own resolution rules, not by a literal "latest approved" filter:
--   loss_accounting: accounting-policies.service.ts find() / policy-bodies-in-force.ts IN_FORCE_SQL;
--   month_close:     workflow-policies.service.ts find() and close/month-context.ts loadMonthContext().
\set ON_ERROR_STOP on
\set tenant_code 'HDPE-TRAIN'
-- the export window: 1 Nov 00:00 -> 15 Nov 00:00 Asia/Tehran (instants), and its plant dates [first, end)
\set window_from '2026-10-31T20:30:00Z'
\set window_to '2026-11-14T20:30:00Z'
\set window_first_date '2026-11-01'
\set window_end_date '2026-11-15'

\echo '== tenant: time zone, calendar system, week start =='
SELECT t.code, t.timezone, t.calendar_system, t.week_start
  FROM tenants t
 WHERE t.code = :'tenant_code';

\echo '== loss_accounting versions in force at some period start of the window (approved only; at each period start the engine takes the unit row over the plant-wide row, then the highest version; none: the engine seeds its default) =='
SELECT p.unit_id, u.code AS unit_code, p.version, p.approved_at,
       p.effective_from, p.effective_to,
       p.body ->> 'grain' AS grain,
       p.body ->> 'dayStart' AS day_start
  FROM accounting_policies p
  JOIN tenants t ON t.id = p.tenant_id
  LEFT JOIN units u ON u.id = p.unit_id
 WHERE t.code = :'tenant_code'
   AND p.policy_kind = 'loss_accounting'
   AND p.approved_at IS NOT NULL
   AND p.effective_from < :'window_to'::timestamptz
   AND (p.effective_to IS NULL OR p.effective_to > :'window_from'::timestamptz)
 ORDER BY p.unit_id NULLS FIRST, p.version DESC;

\echo '== month_close in force now (the engine reads only the plant-wide approved version in force when it runs; none: it seeds its default) =='
SELECT p.version, p.approved_at, p.effective_from, p.effective_to,
       p.body -> 'weekendDays' AS weekend_days,
       p.body ->> 'financialCalendar' AS financial_calendar
  FROM accounting_policies p
  JOIN tenants t ON t.id = p.tenant_id
 WHERE t.code = :'tenant_code'
   AND p.policy_kind = 'month_close'
   AND p.unit_id IS NULL
   AND p.approved_at IS NOT NULL
   AND p.effective_from <= now()
   AND (p.effective_to IS NULL OR p.effective_to > now())
 ORDER BY p.version DESC
 LIMIT 1;

\echo '== month_close versions kept by months that cover the window (a month already acted on keeps its own version) =='
SELECT mc.month_key, mc.calendar, mc.first_date, mc.end_date, mc.state,
       p.version, p.approved_at,
       p.body -> 'weekendDays' AS weekend_days,
       p.body ->> 'financialCalendar' AS financial_calendar
  FROM month_closes mc
  JOIN tenants t ON t.id = mc.tenant_id
  JOIN accounting_policies p ON p.id = mc.policy_id
 WHERE t.code = :'tenant_code'
   AND mc.first_date < :'window_end_date'::date
   AND mc.end_date > :'window_first_date'::date
 ORDER BY mc.first_date;

\echo '== month_close rows the engine never reads (unit-scoped, or plant-wide and not approved) =='
SELECT count(*) FILTER (WHERE p.unit_id IS NOT NULL) AS unit_scoped,
       count(*) FILTER (WHERE p.unit_id IS NULL AND p.approved_at IS NULL) AS plant_wide_unapproved
  FROM accounting_policies p
  JOIN tenants t ON t.id = p.tenant_id
 WHERE t.code = :'tenant_code'
   AND p.policy_kind = 'month_close';

\echo '== sites =='
SELECT s.name, s.timezone, s.timezone_fallback, s.operational_day_start, s.is_default
  FROM sites s
  JOIN tenants t ON t.id = s.tenant_id
 WHERE t.code = :'tenant_code'
 ORDER BY s.is_default DESC, s.name;

\echo '== calendar versions (every non-draft one) =='
SELECT cv.site_id, cv.unit_id, u.code AS unit_code, cv.version, cv.state,
       cv.effective_from, cv.effective_to, cv.timezone, cv.operational_day_start,
       cv.shift_templates
  FROM calendar_versions cv
  JOIN tenants t ON t.id = cv.tenant_id
  LEFT JOIN units u ON u.id = cv.unit_id
 WHERE t.code = :'tenant_code'
   AND cv.state <> 'draft'
 ORDER BY cv.site_id, cv.unit_id NULLS FIRST, cv.version;

\echo '== T06: calendar versions whose operational day start is no shift template start =='
SELECT count(*) FILTER (WHERE cv.state <> 'draft') AS non_draft_versions,
       count(*) AS all_versions
  FROM calendar_versions cv
  JOIN tenants t ON t.id = cv.tenant_id
 WHERE t.code = :'tenant_code'
   AND NOT EXISTS (
         SELECT 1
           FROM jsonb_array_elements(cv.shift_templates) st
          WHERE left(st ->> 'startLocal', 5) = to_char(cv.operational_day_start, 'HH24:MI'));

\echo '== A04: calendar versions with an exclusion from / to without seconds (refused at write from Task 1.2; must keep generating shifts) =='
SELECT count(*) FILTER (WHERE cv.state <> 'draft') AS non_draft_versions,
       count(*) AS all_versions
  FROM calendar_versions cv
  JOIN tenants t ON t.id = cv.tenant_id
 WHERE t.code = :'tenant_code'
   AND EXISTS (
         SELECT 1
           FROM jsonb_array_elements(cv.exclusions) ex
          WHERE (ex ->> 'from') !~ 'T\d{2}:\d{2}:\d{2}'
             OR (ex ->> 'to') !~ 'T\d{2}:\d{2}:\d{2}');

\echo '== T13: sites and calendar versions whose time zone differs from the plant time zone =='
SELECT 'site' AS record, s.name, NULL::int AS version, NULL::text AS state,
       s.timezone, t.timezone AS plant_timezone
  FROM sites s
  JOIN tenants t ON t.id = s.tenant_id
 WHERE t.code = :'tenant_code'
   AND s.timezone IS DISTINCT FROM t.timezone
UNION ALL
SELECT 'calendar version', coalesce(u.code, si.name), cv.version, cv.state::text,
       cv.timezone, t.timezone
  FROM calendar_versions cv
  JOIN tenants t ON t.id = cv.tenant_id
  JOIN sites si ON si.id = cv.site_id
  LEFT JOIN units u ON u.id = cv.unit_id
 WHERE t.code = :'tenant_code'
   AND cv.timezone IS DISTINCT FROM t.timezone
 ORDER BY 1, 2, 3;
