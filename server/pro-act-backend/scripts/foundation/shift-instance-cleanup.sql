-- Final wave 4 (P7 7.1 premise): removes one plant's shift data the pre-deploy facts (o1) and (o2) of
-- p7-hygiene-facts.sql list — shift instances starting at or after their unit's retirement (none may carry a
-- production or plan period: the script stops if one does) and crew ids that no rotation puts on that shift that day
-- (cleared to NULL, as a crew conflict leaves them). WRITES; one transaction. Dev data or an owner-approved run only.
-- Run from server/pro-act-backend:
--   docker exec -i proact-postgres psql -U postgres -d proact -v ON_ERROR_STOP=1 -v tenant=HDPE-TRAIN \
--     < scripts/foundation/shift-instance-cleanup.sql
\set ON_ERROR_STOP on
BEGIN;

CREATE TEMP TABLE cleanup_tenant ON COMMIT DROP AS
  SELECT id FROM tenants WHERE code = :'tenant';

DO $$
BEGIN
  IF (SELECT count(*) FROM cleanup_tenant) <> 1 THEN
    RAISE EXCEPTION 'no single plant with that code';
  END IF;
  IF EXISTS (
    SELECT 1 FROM shift_instances si
      JOIN units u ON u.id = si.unit_id AND u.retired_at IS NOT NULL
      JOIN production_periods p ON p.shift_instance_id = si.id
     WHERE si.tenant_id = (SELECT id FROM cleanup_tenant) AND si.utc_start >= u.retired_at
  ) THEN
    RAISE EXCEPTION 'a shift instance after its unit''s retirement carries a production period: not removed';
  END IF;
  IF EXISTS (
    SELECT 1 FROM shift_instances si
      JOIN units u ON u.id = si.unit_id AND u.retired_at IS NOT NULL
      JOIN plan_periods pp ON pp.shift_instance_id = si.id
     WHERE si.tenant_id = (SELECT id FROM cleanup_tenant) AND si.utc_start >= u.retired_at
  ) THEN
    -- plan_periods.shift_instance_id is ON DELETE SET NULL: the delete would quietly unlink the plan period
    RAISE EXCEPTION 'a shift instance after its unit''s retirement carries a plan period: not removed';
  END IF;
END $$;

\echo '== shift instances starting at or after their unit''s retirement, deleted =='
WITH gone AS (
  DELETE FROM shift_instances si
   USING units u
   WHERE u.id = si.unit_id AND u.retired_at IS NOT NULL AND si.utc_start >= u.retired_at
     AND si.tenant_id = (SELECT id FROM cleanup_tenant)
  RETURNING si.unit_id
)
SELECT u.code AS unit_code, count(*) AS deleted FROM gone JOIN units u ON u.id = gone.unit_id GROUP BY u.code;

\echo '== crew ids no rotation puts on that shift that day, cleared =='
WITH stale AS (
  SELECT si.id
    FROM shift_instances si
    LEFT JOIN crew_rotations r
      ON r.crew_id = si.crew_id AND r.effective_from <= si.local_date
     AND (r.effective_to IS NULL OR r.effective_to > si.local_date)
   WHERE si.tenant_id = (SELECT id FROM cleanup_tenant) AND si.crew_id IS NOT NULL
     AND (r.id IS NULL
          OR (r.pattern->'cycle'->>(((si.local_date - (r.pattern->>'anchorDate')::date)
                % jsonb_array_length(r.pattern->'cycle') + jsonb_array_length(r.pattern->'cycle'))
                % jsonb_array_length(r.pattern->'cycle'))) IS DISTINCT FROM si.shift_name)
), cleared AS (
  UPDATE shift_instances si
     SET crew_id = NULL, updated_at = now(), row_version = si.row_version + 1
    FROM stale WHERE si.id = stale.id
  RETURNING si.unit_id
)
SELECT u.code AS unit_code, count(*) AS cleared FROM cleared JOIN units u ON u.id = cleared.unit_id GROUP BY u.code;

COMMIT;
