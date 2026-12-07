-- P2 Task 2.10 Step 3 (D-P2-4): the USD value figures of a database, to compare before / after USD only.
-- SELECT only. Run read-only against the restored proact_baseline, once before this branch boots (as-is)
-- and once after the recalculation; the two outputs must be identical:
--   docker exec -e PGOPTIONS='-c default_transaction_read_only=on' -i proact-test-postgres \
--     psql -U <user> -d proact_baseline -X -A -F '|' -v ON_ERROR_STOP=1 < scripts/foundation/usd-values.sql \
--     > docs/foundation/usd-values-before.txt        (after: usd-values-after.txt)
-- Part 1: the current run of every open or approved revision (period_valuation_totals of current_run_id).
-- Part 2: the approved figures (approved_valuation_totals of each approved revision).
-- Rows are per tenant, period, revision and view (run totals also per ledger); kinds and slices are summed
-- within a view only (views are never added to each other). unvalued_cells counts USD cells with no amount,
-- so a value that turns unvalued shows as a changed row even when the sum does not move.

SELECT 'run' AS source,
       r.tenant_id,
       r.period_id,
       r.revision,
       r.lifecycle::text AS lifecycle,
       t.ledger::text AS ledger,
       t.view::text AS view,
       SUM(t.amount) AS usd_amount,
       COUNT(*) FILTER (WHERE t.amount IS NULL) AS unvalued_cells,
       SUM(t.valued_lines) AS valued_lines,
       SUM(t.unvalued_lines) AS unvalued_lines
FROM accounting_revisions r
JOIN period_valuation_totals t
  ON t.run_id = r.current_run_id AND t.tenant_id = r.tenant_id
WHERE r.lifecycle IN ('draft', 'in_review', 'approved')
  AND t.currency = 'USD'
GROUP BY r.tenant_id, r.period_id, r.revision, r.lifecycle, t.ledger, t.view
ORDER BY r.tenant_id, r.period_id, r.revision, t.ledger, t.view;

SELECT 'approved' AS source,
       a.tenant_id,
       a.period_id,
       r.revision,
       a.view::text AS view,
       SUM(a.amount) AS usd_amount,
       COUNT(*) FILTER (WHERE a.amount IS NULL) AS unvalued_cells,
       SUM(a.valued_lines) AS valued_lines,
       SUM(a.unvalued_lines) AS unvalued_lines
FROM approved_valuation_totals a
JOIN accounting_revisions r
  ON r.id = a.revision_id AND r.tenant_id = a.tenant_id
WHERE a.currency = 'USD'
GROUP BY a.tenant_id, a.period_id, r.revision, a.view
ORDER BY a.tenant_id, a.period_id, r.revision, a.view;
