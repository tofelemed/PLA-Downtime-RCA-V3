-- D15 follow-up: withdraws one plant's open RCA recommendations whose production event was retracted before the
-- deploy that withdraws them on retraction (commits 48e19c9d, 4ff6bf49, 24377bf9) — the rows the pre-deploy fact (o3)
-- of p7-hygiene-facts.sql lists. Each row is dismissed the way the app does it (trigger-withdrawer.ts withdraw with
-- kind 'retraction'): state dismissed, resolved_by NULL (the system, not a person), resolved_at now, detail gains
-- dismissedBy 'event-retraction' and dismissReason 'withdrawn: the event was retracted'. Only outcome 'recommended'
-- rows (trigger-withdrawal.ts retractedOpen): cases, links and resolved rows stay. A retraction withdrawal is final
-- (isReopenable is false for it). WRITES; one transaction. Dev data or an owner-approved run only.
-- Run from server/pro-act-backend:
--   docker exec -i proact-postgres psql -U postgres -d proact -v ON_ERROR_STOP=1 -v tenant=HDPE-TRAIN \
--     < scripts/foundation/retracted-rca-cleanup.sql
\set ON_ERROR_STOP on
BEGIN;

CREATE TEMP TABLE cleanup_tenant ON COMMIT DROP AS
  SELECT id FROM tenants WHERE code = :'tenant';

DO $$
BEGIN
  IF (SELECT count(*) FROM cleanup_tenant) <> 1 THEN
    RAISE EXCEPTION 'no single plant with that code';
  END IF;
END $$;

\echo '== open RCA recommendations of a retracted event, withdrawn (event-retraction) =='
WITH stale AS (
  SELECT te.id
    FROM rca_trigger_evaluations te
    JOIN production_events e
      ON e.id = te.event_id AND e.tenant_id = te.tenant_id AND e.retracted_at IS NOT NULL
   WHERE te.tenant_id = (SELECT id FROM cleanup_tenant)
     AND te.state = 'open' AND te.outcome = 'recommended'
     FOR UPDATE OF te
), withdrawn AS (
  UPDATE rca_trigger_evaluations te
     SET state = 'dismissed', resolved_by = NULL, resolved_at = now(),
         detail = te.detail || jsonb_build_object('dismissReason', 'withdrawn: the event was retracted',
                                                  'dismissedBy', 'event-retraction'),
         updated_at = now(), row_version = te.row_version + 1
    FROM stale WHERE te.id = stale.id
  RETURNING te.id, te.event_id, te.trigger, te.provisional
)
SELECT w.event_id, e.retracted_at, w.trigger, w.provisional, w.id AS evaluation_id
  FROM withdrawn w JOIN production_events e ON e.id = w.event_id
 ORDER BY e.retracted_at, w.event_id, w.trigger;

COMMIT;
