-- Task 2.1 (Phase 2, USD only, owner decisions 9 and F3): read-only facts on the IRR and FX data that
-- migration `UsdOnlyData` (Task 2.6) deletes or rewrites, grouped by tenant code. SELECT only.
-- Run read-only against the dev database (the session refuses writes), from server/pro-act-backend:
--   docker exec -e PGOPTIONS="-c default_transaction_read_only=on" -i proact-postgres psql -U postgres -d proact
--     -v ON_ERROR_STOP=1 < scripts/foundation/usd-only-facts.sql > ../../docs/foundation/usd-only-facts-2026-11-29.txt
-- The "changes" columns repeat the expressions of the UsdOnlyData plan (P2 plan, Task 2.6) so each count is
-- the number of rows whose stored content the migration changes, not only the rows its WHERE clause visits.
\set ON_ERROR_STOP on
\pset footer on

\echo '== tenants =='
SELECT t.code, t.name, t.is_active
  FROM tenants t
 ORDER BY t.code;

\echo '== loss_line_valuations: rows by currency (UsdOnlyData deletes every non-USD row) =='
SELECT coalesce(t.code, '(no tenant)') AS tenant, v.currency, count(*) AS rows,
       count(DISTINCT v.run_id) AS runs
  FROM loss_line_valuations v
  LEFT JOIN tenants t ON t.id = v.tenant_id
 GROUP BY 1, 2
 ORDER BY 1, 2;

\echo '== period_valuation_totals: rows by currency (UsdOnlyData deletes every non-USD row) =='
SELECT coalesce(t.code, '(no tenant)') AS tenant, v.currency, count(*) AS rows,
       count(DISTINCT v.run_id) AS runs
  FROM period_valuation_totals v
  LEFT JOIN tenants t ON t.id = v.tenant_id
 GROUP BY 1, 2
 ORDER BY 1, 2;

\echo '== approved_loss_line_valuations: rows by currency (UsdOnlyData deletes every non-USD row) =='
SELECT coalesce(t.code, '(no tenant)') AS tenant, v.currency, count(*) AS rows
  FROM approved_loss_line_valuations v
  LEFT JOIN tenants t ON t.id = v.tenant_id
 GROUP BY 1, 2
 ORDER BY 1, 2;

\echo '== approved_valuation_totals: rows by currency (UsdOnlyData deletes every non-USD row) =='
SELECT coalesce(t.code, '(no tenant)') AS tenant, v.currency, count(*) AS rows,
       count(DISTINCT v.revision_id) AS revisions
  FROM approved_valuation_totals v
  LEFT JOIN tenants t ON t.id = v.tenant_id
 GROUP BY 1, 2
 ORDER BY 1, 2;

\echo '== valuation_rates: rows by currency and state (UsdOnlyData deletes a non-null non-USD currency; null = non-monetary basis) =='
SELECT coalesce(t.code, '(no tenant)') AS tenant, coalesce(r.currency, '(null)') AS currency,
       r.state, count(*) AS rows
  FROM valuation_rates r
  LEFT JOIN tenants t ON t.id = r.tenant_id
 GROUP BY 1, 2, 3
 ORDER BY 1, 2, 3;

\echo '== fx_rates: rows by state, rate_type and provisional (UsdOnlyData drops the table) =='
SELECT coalesce(t.code, '(no tenant)') AS tenant, f.state, f.rate_type, f.provisional,
       count(*) AS rows,
       string_agg(DISTINCT f.from_currency || '>' || f.to_currency, ', ') AS pairs
  FROM fx_rates f
  LEFT JOIN tenants t ON t.id = f.tenant_id
 GROUP BY 1, 2, 3, 4
 ORDER BY 1, 2, 3, 4;

\echo '== rca_actions with a claimed currency: rows by currency (UsdOnlyData clears a non-USD claim) =='
SELECT coalesce(t.code, '(no tenant)') AS tenant, a.claimed_currency, count(*) AS rows,
       count(*) FILTER (WHERE a.claimed_avoided_loss IS NOT NULL) AS with_amount
  FROM rca_actions a
  LEFT JOIN tenants t ON t.id = a.tenant_id
 WHERE a.claimed_currency IS NOT NULL
 GROUP BY 1, 2
 ORDER BY 1, 2;

\echo '== accounting_policies valuation_basis: every version (changes = the UsdOnlyData body rewrite alters it) =='
SELECT coalesce(t.code, '(no tenant)') AS tenant, coalesce(p.unit_id::text, 'tenant') AS scope,
       p.version, p.approved_at IS NOT NULL AS approved, p.rejected_at IS NOT NULL AS rejected,
       p.effective_from, p.effective_to,
       p.body -> 'reportingCurrencies' AS reporting_currencies,
       p.body ->> 'currency' AS currency,
       p.body ->> 'fxPolicy' AS fx_policy,
       concat_ws(',',
         CASE WHEN p.body ? 'fxPolicy' THEN 'fxPolicy' END,
         CASE WHEN p.body ? 'fxRateType' THEN 'fxRateType' END,
         CASE WHEN p.body ? 'fxDateRule' THEN 'fxDateRule' END,
         CASE WHEN p.body ? 'fxAverageMaxDeviation' THEN 'fxAverageMaxDeviation' END) AS fx_keys_present,
       (CASE
          WHEN p.body ->> 'currency' = 'XXX'
            THEN p.body - 'fxPolicy' - 'fxRateType' - 'fxDateRule' - 'fxAverageMaxDeviation'
          ELSE (p.body - 'currency' - 'fxPolicy' - 'fxRateType' - 'fxDateRule' - 'fxAverageMaxDeviation')
               || '{"reportingCurrencies":["USD"]}'
        END) IS DISTINCT FROM p.body AS changes
  FROM accounting_policies p
  LEFT JOIN tenants t ON t.id = p.tenant_id
 WHERE p.policy_kind = 'valuation_basis'
 ORDER BY 1, 2, p.version;

\echo '== accounting_policies rca_policy: every version (changes = a non-USD cost currency, cleared by UsdOnlyData) =='
SELECT coalesce(t.code, '(no tenant)') AS tenant, coalesce(p.unit_id::text, 'tenant') AS scope,
       p.version, p.approved_at IS NOT NULL AS approved, p.rejected_at IS NOT NULL AS rejected,
       p.effective_from, p.effective_to,
       p.body ->> 'costThreshold' AS cost_threshold,
       p.body ->> 'costCurrency' AS cost_currency,
       coalesce(p.body ->> 'costCurrency' <> 'USD', false) AS changes
  FROM accounting_policies p
  LEFT JOIN tenants t ON t.id = p.tenant_id
 WHERE p.policy_kind = 'rca_policy'
 ORDER BY 1, 2, p.version;

\echo '== period_change_proposals: rows whose before (or after) values.amounts hold a non-USD entry, by state =='
WITH sides AS (
  SELECT x.tenant_id, x.state,
         EXISTS (SELECT 1
                   FROM jsonb_array_elements(CASE WHEN jsonb_typeof(x.before -> 'values' -> 'amounts') = 'array'
                                                  THEN x.before -> 'values' -> 'amounts' ELSE '[]'::jsonb END) a
                  WHERE a ->> 'currency' IS DISTINCT FROM 'USD') AS before_non_usd,
         EXISTS (SELECT 1
                   FROM jsonb_array_elements(CASE WHEN jsonb_typeof(x.after -> 'values' -> 'amounts') = 'array'
                                                  THEN x.after -> 'values' -> 'amounts' ELSE '[]'::jsonb END) a
                  WHERE a ->> 'currency' IS DISTINCT FROM 'USD') AS after_non_usd
    FROM period_change_proposals x
)
SELECT coalesce(t.code, '(no tenant)') AS tenant, s.state, count(*) AS proposals,
       count(*) FILTER (WHERE s.before_non_usd) AS before_non_usd,
       count(*) FILTER (WHERE s.after_non_usd) AS after_non_usd,
       count(*) FILTER (WHERE s.before_non_usd OR s.after_non_usd) AS either_non_usd
  FROM sides s
  LEFT JOIN tenants t ON t.id = s.tenant_id
 GROUP BY 1, 2
 ORDER BY 1, 2;

\echo '== period_change_proposals: currencies found in before.values.amounts (entry count) =='
SELECT coalesce(t.code, '(no tenant)') AS tenant, coalesce(a ->> 'currency', '(null)') AS currency,
       count(*) AS entries, count(DISTINCT x.id) AS proposals
  FROM period_change_proposals x
  LEFT JOIN tenants t ON t.id = x.tenant_id
 CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(x.before -> 'values' -> 'amounts') = 'array'
                                              THEN x.before -> 'values' -> 'amounts' ELSE '[]'::jsonb END) a
 GROUP BY 1, 2
 ORDER BY 1, 2;

\echo '== accounting_revisions in review (they will need resubmission; irr_rows = non-USD line valuations of the submitted run) =='
SELECT coalesce(t.code, '(no tenant)') AS tenant, r.id, r.period_id, r.revision, r.submitted_at,
       r.submitted_run_id,
       (SELECT count(*) FROM loss_line_valuations v
         WHERE v.run_id = r.submitted_run_id AND v.currency <> 'USD') AS irr_rows
  FROM accounting_revisions r
  LEFT JOIN tenants t ON t.id = r.tenant_id
 WHERE r.lifecycle = 'in_review'
 ORDER BY 1, r.submitted_at, r.id;

\echo '== accounting_revisions in review: count per tenant =='
SELECT coalesce(t.code, '(no tenant)') AS tenant, count(*) AS in_review
  FROM accounting_revisions r
  LEFT JOIN tenants t ON t.id = r.tenant_id
 WHERE r.lifecycle = 'in_review'
 GROUP BY 1
 ORDER BY 1;

\echo '== outbox: pending rows (published_at IS NULL) with payload subject fx_rate, by type and state =='
SELECT coalesce(t.code, '(no tenant)') AS tenant, o.type, o.state, count(*) AS rows,
       min(o.created_at) AS oldest, max(o.created_at) AS newest
  FROM outbox o
  LEFT JOIN tenants t ON t.id = o.tenant_id
 WHERE o.published_at IS NULL
   AND o.payload ->> 'subject' = 'fx_rate'
 GROUP BY 1, 2, 3
 ORDER BY 1, 2, 3;

\echo '== summary: rows UsdOnlyData will delete or rewrite, per tenant and table (0 = nothing to do) =='
WITH plan_tables (ord, tbl, action) AS (
  VALUES (1, 'loss_line_valuations', 'delete'),
         (2, 'period_valuation_totals', 'delete'),
         (3, 'approved_loss_line_valuations', 'delete'),
         (4, 'approved_valuation_totals', 'delete'),
         (5, 'valuation_rates', 'delete'),
         (6, 'fx_rates', 'delete (table dropped)'),
         (7, 'rca_actions', 'rewrite (claim cleared)'),
         (8, 'accounting_policies valuation_basis', 'rewrite (body)'),
         (9, 'accounting_policies rca_policy', 'rewrite (cost limit cleared)'),
         (10, 'period_change_proposals', 'rewrite (non-USD amounts removed)')
), counts AS (
  SELECT tenant_id, 'loss_line_valuations' AS tbl, 'delete' AS action, count(*) AS rows
    FROM loss_line_valuations WHERE currency <> 'USD' GROUP BY tenant_id
  UNION ALL
  SELECT tenant_id, 'period_valuation_totals', 'delete', count(*)
    FROM period_valuation_totals WHERE currency <> 'USD' GROUP BY tenant_id
  UNION ALL
  SELECT tenant_id, 'approved_loss_line_valuations', 'delete', count(*)
    FROM approved_loss_line_valuations WHERE currency <> 'USD' GROUP BY tenant_id
  UNION ALL
  SELECT tenant_id, 'approved_valuation_totals', 'delete', count(*)
    FROM approved_valuation_totals WHERE currency <> 'USD' GROUP BY tenant_id
  UNION ALL
  SELECT tenant_id, 'valuation_rates', 'delete', count(*)
    FROM valuation_rates WHERE currency IS NOT NULL AND currency <> 'USD' GROUP BY tenant_id
  UNION ALL
  SELECT tenant_id, 'fx_rates', 'delete (table dropped)', count(*)
    FROM fx_rates GROUP BY tenant_id
  UNION ALL
  SELECT tenant_id, 'rca_actions', 'rewrite (claim cleared)', count(*)
    FROM rca_actions WHERE claimed_currency <> 'USD' GROUP BY tenant_id
  UNION ALL
  SELECT tenant_id, 'accounting_policies valuation_basis', 'rewrite (body)', count(*)
    FROM accounting_policies
   WHERE policy_kind = 'valuation_basis'
     AND (CASE
            WHEN body ->> 'currency' = 'XXX'
              THEN body - 'fxPolicy' - 'fxRateType' - 'fxDateRule' - 'fxAverageMaxDeviation'
            ELSE (body - 'currency' - 'fxPolicy' - 'fxRateType' - 'fxDateRule' - 'fxAverageMaxDeviation')
                 || '{"reportingCurrencies":["USD"]}'
          END) IS DISTINCT FROM body
   GROUP BY tenant_id
  UNION ALL
  SELECT tenant_id, 'accounting_policies rca_policy', 'rewrite (cost limit cleared)', count(*)
    FROM accounting_policies
   WHERE policy_kind = 'rca_policy' AND body ->> 'costCurrency' <> 'USD'
   GROUP BY tenant_id
  UNION ALL
  SELECT tenant_id, 'period_change_proposals', 'rewrite (non-USD amounts removed)', count(*)
    FROM period_change_proposals x
   WHERE EXISTS (SELECT 1
                   FROM jsonb_array_elements(CASE WHEN jsonb_typeof(x.before -> 'values' -> 'amounts') = 'array'
                                                  THEN x.before -> 'values' -> 'amounts' ELSE '[]'::jsonb END) a
                  WHERE a ->> 'currency' IS DISTINCT FROM 'USD')
      OR EXISTS (SELECT 1
                   FROM jsonb_array_elements(CASE WHEN jsonb_typeof(x.after -> 'values' -> 'amounts') = 'array'
                                                  THEN x.after -> 'values' -> 'amounts' ELSE '[]'::jsonb END) a
                  WHERE a ->> 'currency' IS DISTINCT FROM 'USD')
   GROUP BY tenant_id
)
SELECT s.tenant, s.tbl AS "table", s.action, s.rows
  FROM (SELECT t.code AS tenant, tb.ord, tb.tbl, tb.action, coalesce(c.rows, 0) AS rows
          FROM tenants t
         CROSS JOIN plan_tables tb
          LEFT JOIN counts c ON c.tenant_id = t.id AND c.tbl = tb.tbl
        UNION ALL
        -- rows whose tenant_id has no tenants row (none expected)
        SELECT '(no tenant)', tb.ord, tb.tbl, tb.action, c.rows
          FROM counts c
          JOIN plan_tables tb ON tb.tbl = c.tbl
         WHERE NOT EXISTS (SELECT 1 FROM tenants t WHERE t.id = c.tenant_id)) s
 ORDER BY s.tenant, s.ord;
