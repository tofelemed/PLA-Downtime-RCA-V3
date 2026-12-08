-- Phase 8 start (Task 8.0): read-only facts about the rows the P8 deletions touch, grouped by tenant code.
-- SELECT only. Run against the dev database with a read-only session:
--   docker exec -e PGOPTIONS="-c default_transaction_read_only=on" -i proact-postgres \
--     psql -U postgres -d proact -v ON_ERROR_STOP=1 < scripts/foundation/p8-delete-facts.sql
\pset pager off
\pset footer off

\echo '(a) rows of every table P8 drops, by tenant code'
WITH counts AS (
  SELECT 'pi_open_frames' AS tbl, tenant_id FROM pi_open_frames
  UNION ALL SELECT 'pi_page_manifests', tenant_id FROM pi_page_manifests
  UNION ALL SELECT 'pi_sync_job_links', tenant_id FROM pi_sync_job_links
  UNION ALL SELECT 'pi_connections', tenant_id FROM pi_connections
  UNION ALL SELECT 'pi_sync_watermarks', tenant_id FROM pi_sync_watermarks
  UNION ALL SELECT 'pi_sync_jobs', tenant_id FROM pi_sync_jobs
  UNION ALL SELECT 'external_production_reports', tenant_id FROM external_production_reports
  UNION ALL SELECT 'source_status_mappings:' || state, tenant_id FROM source_status_mappings
  UNION ALL SELECT 'attribute_mapping_versions', tenant_id FROM attribute_mapping_versions
  UNION ALL SELECT 'source_mappings', tenant_id FROM source_mappings
  UNION ALL SELECT 'source_hierarchy_mappings', tenant_id FROM source_hierarchy_mappings
  UNION ALL SELECT 'pi_mappings', tenant_id FROM pi_mappings
  UNION ALL SELECT 'af_bindings', tenant_id FROM af_bindings
)
SELECT c.tbl, coalesce(t.code, '(no tenant)') AS tenant, count(*) AS n
FROM counts c LEFT JOIN tenants t ON t.id = c.tenant_id
GROUP BY 1, 2 ORDER BY 1, 2;

\echo '(b) integration_connections by source_type, is_active and payload profile kind'
SELECT t.code AS tenant, ic.source_type, ic.is_active,
       coalesce(ic.endpoint_config -> 'payloadProfile' ->> 'kind', '(none)') AS profile_kind, count(*) AS n
FROM integration_connections ic JOIN tenants t ON t.id = ic.tenant_id
GROUP BY 1, 2, 3, 4 ORDER BY 1, 2, 3, 4;

\echo '(c) signals per connection source_type'
SELECT t.code AS tenant, coalesce(ic.source_type::text, '(no connection)') AS source_type, count(*) AS n
FROM signals s JOIN tenants t ON t.id = s.tenant_id
LEFT JOIN integration_connections ic ON ic.id = s.connection_id
GROUP BY 1, 2 ORDER BY 1, 2;

\echo '(d) approved source_authority versions in force naming a source outside (mqtt, manual)'
SELECT t.code AS tenant, p.unit_id, p.version, p.effective_from, p.effective_to,
       p.body ->> 'primarySource' AS primary_source,
       p.body -> 'fallback' ->> 'source' AS fallback_source,
       (SELECT string_agg(DISTINCT e ->> 'source', ',')
          FROM jsonb_array_elements(coalesce(p.body -> 'measurementHierarchy' -> 'entries', '[]'::jsonb)) e) AS hierarchy_sources
FROM accounting_policies p JOIN tenants t ON t.id = p.tenant_id
WHERE p.policy_kind = 'source_authority' AND p.approved_at IS NOT NULL
  AND p.effective_from <= now() AND (p.effective_to IS NULL OR p.effective_to > now())
  AND (coalesce(p.body ->> 'primarySource', '') NOT IN ('mqtt', 'manual')
    OR coalesce(p.body -> 'fallback' ->> 'source', 'mqtt') NOT IN ('mqtt', 'manual')
    OR EXISTS (SELECT 1 FROM jsonb_array_elements(coalesce(p.body -> 'measurementHierarchy' -> 'entries', '[]'::jsonb)) e
               WHERE e ->> 'source' NOT IN ('mqtt', 'manual')))
ORDER BY 1, 2, 3;

\echo '(d2) every approved source_authority version in force (for context)'
SELECT t.code AS tenant, count(*) AS in_force,
       string_agg(DISTINCT p.body ->> 'primarySource', ',') AS primary_sources,
       string_agg(DISTINCT coalesce(p.body -> 'fallback' ->> 'source', '(none)'), ',') AS fallback_sources
FROM accounting_policies p JOIN tenants t ON t.id = p.tenant_id
WHERE p.policy_kind = 'source_authority' AND p.approved_at IS NOT NULL
  AND p.effective_from <= now() AND (p.effective_to IS NULL OR p.effective_to > now())
GROUP BY 1 ORDER BY 1;

\echo '(e) actuals_jobs by kind and state'
SELECT t.code AS tenant, j.kind, j.state, count(*) AS n
FROM actuals_jobs j JOIN tenants t ON t.id = j.tenant_id
GROUP BY 1, 2, 3 ORDER BY 1, 2, 3;

\echo '(f1) loss_line_valuations: FX reasons and the fields 8.2a drops'
SELECT t.code AS tenant,
       count(*) FILTER (WHERE v.reason IN ('fx_rate_missing', 'fx_rate_provisional', 'fx_average_not_representative')) AS fx_reason,
       count(*) FILTER (WHERE v.native = false) AS not_native,
       count(*) FILTER (WHERE v.provisional = true) AS provisional,
       count(*) FILTER (WHERE jsonb_array_length(coalesce(v.fx_rate_ids, '[]'::jsonb)) > 0) AS with_fx_rate_ids,
       count(*) AS total
FROM loss_line_valuations v JOIN tenants t ON t.id = v.tenant_id
GROUP BY 1 ORDER BY 1;

\echo '(f2) approved_loss_line_valuations: FX reasons and provisional'
SELECT t.code AS tenant,
       count(*) FILTER (WHERE v.reason IN ('fx_rate_missing', 'fx_rate_provisional', 'fx_average_not_representative')) AS fx_reason,
       count(*) FILTER (WHERE v.provisional = true) AS provisional,
       count(*) AS total
FROM approved_loss_line_valuations v JOIN tenants t ON t.id = v.tenant_id
GROUP BY 1 ORDER BY 1;

\echo '(f3) period_valuation_totals and approved_valuation_totals: fx_missing_lines > 0, native_amount <> amount'
SELECT 'period_valuation_totals' AS tbl, t.code AS tenant,
       count(*) FILTER (WHERE v.fx_missing_lines > 0) AS fx_missing,
       count(*) FILTER (WHERE v.native_amount IS DISTINCT FROM v.amount) AS native_differs,
       count(*) AS total
FROM period_valuation_totals v JOIN tenants t ON t.id = v.tenant_id GROUP BY 1, 2
UNION ALL
SELECT 'approved_valuation_totals', t.code,
       count(*) FILTER (WHERE v.fx_missing_lines > 0),
       count(*) FILTER (WHERE v.native_amount IS DISTINCT FROM v.amount),
       count(*)
FROM approved_valuation_totals v JOIN tenants t ON t.id = v.tenant_id GROUP BY 1, 2
ORDER BY 1, 2;

\echo '(g) valuation_basis bodies that still hold FX or currency keys'
SELECT t.code AS tenant, p.version, p.approved_at IS NOT NULL AS approved,
       p.body ? 'fxPolicy' AS fx_policy, p.body ? 'fxRateType' AS fx_rate_type, p.body ? 'fxDateRule' AS fx_date_rule,
       p.body ? 'fxAverageMaxDeviation' AS fx_avg_dev, p.body ? 'currency' AS currency
FROM accounting_policies p JOIN tenants t ON t.id = p.tenant_id
WHERE p.policy_kind = 'valuation_basis'
  AND (p.body ?| ARRAY['fxPolicy', 'fxRateType', 'fxDateRule', 'fxAverageMaxDeviation', 'currency'])
ORDER BY 1, 2;

\echo '(h) event_review_items of kind declared_window_mismatch by state'
SELECT t.code AS tenant, r.state, count(*) AS n
FROM event_review_items r JOIN tenants t ON t.id = r.tenant_id
WHERE r.kind::text = 'declared_window_mismatch'
GROUP BY 1, 2 ORDER BY 1, 2;

\echo '(i) approved oee_policy versions with transitionAllowanceInPlan = planned'
SELECT t.code AS tenant, p.policy_kind, count(*) AS n
FROM accounting_policies p JOIN tenants t ON t.id = p.tenant_id
WHERE p.body ->> 'transitionAllowanceInPlan' = 'planned' AND p.approved_at IS NOT NULL
GROUP BY 1, 2 ORDER BY 1, 2;

\echo '(j) stored branding (application-wide app_settings key branding; export-brand.ts reads tenant_id IS NULL)'
SELECT coalesce(t.code, '(application-wide)') AS tenant,
       (s.value::jsonb ->> 'logo') IS NOT NULL AND (s.value::jsonb ->> 'logo') <> '' AS logo_present
FROM app_settings s LEFT JOIN tenants t ON t.id = s.tenant_id
WHERE s.key = 'branding' AND s.user_id IS NULL;

\echo '(k) tenants without a default site'
SELECT t.code AS tenant
FROM tenants t
WHERE NOT EXISTS (SELECT 1 FROM sites s WHERE s.tenant_id = t.id AND s.is_default)
ORDER BY 1;

\echo '(l) raw_observations of the last 30 days on a connection whose profile kind P8 removes'
SELECT t.code AS tenant, ic.endpoint_config -> 'payloadProfile' ->> 'kind' AS profile_kind, r.kind, count(*) AS n
FROM raw_observations r
JOIN integration_connections ic ON ic.id = r.connection_id
JOIN tenants t ON t.id = r.tenant_id
WHERE r.received_at >= now() - interval '30 days'
  AND (ic.source_type::text <> 'mqtt' OR coalesce(ic.endpoint_config -> 'payloadProfile' ->> 'kind', '(none)') <> 'gateway')
GROUP BY 1, 2, 3 ORDER BY 1, 2, 3;

\echo '(m1) sites: timezone differing from the tenant zone, timezone_fallback (boolean) set, operational_day_start set'
SELECT t.code AS tenant, t.timezone AS tenant_zone, s.name, s.timezone, s.timezone_fallback, s.operational_day_start
FROM sites s JOIN tenants t ON t.id = s.tenant_id
WHERE s.timezone IS DISTINCT FROM t.timezone OR s.timezone_fallback IS TRUE OR s.operational_day_start IS NOT NULL
ORDER BY 1, 3;

\echo '(m2) calendar_versions whose timezone differs from the tenant zone'
SELECT t.code AS tenant, t.timezone AS tenant_zone, c.timezone, c.state, count(*) AS n
FROM calendar_versions c JOIN tenants t ON t.id = c.tenant_id
WHERE c.timezone IS DISTINCT FROM t.timezone
GROUP BY 1, 2, 3, 4 ORDER BY 1, 3, 4;

\echo '(n) users test@example.com and %@acme.com (for 8.3b)'
SELECT u.email, u.role, u.is_active, coalesce(t.code, '(no tenant)') AS tenant
FROM users u LEFT JOIN tenants t ON t.id = u.tenant_id
WHERE u.email = 'test@example.com' OR u.email LIKE '%@acme.com'
ORDER BY 1;
