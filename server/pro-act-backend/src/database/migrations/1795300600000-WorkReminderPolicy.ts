import { MigrationInterface, QueryRunner } from 'typeorm';
import { addPolicyKind, dropPolicyKind } from '../policy-kind-enum';

const NAME = 'WorkReminderPolicy1795300600000';
const KIND = 'work_reminders';
const ACTION = 'policy.work_reminders.approved';
export const REMINDER_SEED_NOTE =
  'Carried over from the deployment defaults (NOTIFY_*), owner decision 26';

/** The `NOTIFY_*` defaults the reminders used until now (applied migrations never import app code). */
const DEFAULT_BODY = {
  dueLeadDays: 2,
  overdueEscalateDays: 7,
  uncodedAgeHours: 4,
  uncodedEscalateHours: 24,
  longStopHours: 2,
  longStopEscalateHours: 8,
};

/**
 * Decision 26 (C08): the work and downtime reminder timings become the plant rule `work_reminders`. The kind is
 * added by rebuilding the enum (`addPolicyKind`, F03), so this transaction may insert rows of it even on a
 * database whose enum was committed earlier. Every existing plant gets version 1 approved once with today's
 * timings, so no reminder changes (owner N2; no deployment sets a `NOTIFY_*` override, 6.0 STOP (d)), with one
 * "System (migration)" history entry each (D-P6-4). `down` removes those entries (under a retention cutoff:
 * `audit_log` is append-only), the rows, then the kind.
 */
export class WorkReminderPolicy1795300600000 implements MigrationInterface {
  name = NAME;

  public async up(queryRunner: QueryRunner): Promise<void> {
    await addPolicyKind(queryRunner, KIND);
    await queryRunner.query(
      `INSERT INTO "accounting_policies" ("tenant_id", "row_version", "policy_kind", "unit_id", "scope_key",
              "version", "body", "effective_from", "approved_at", "approved_by", "notes")
       SELECT t."id", 1, '${KIND}'::accounting_policy_kind, NULL, 'tenant', 1, $1::jsonb, now(), now(), NULL, $2
         FROM "tenants" t
        WHERE NOT EXISTS (SELECT 1 FROM "accounting_policies" p
                           WHERE p."tenant_id" = t."id" AND p."policy_kind"::text = '${KIND}')`,
      [JSON.stringify(DEFAULT_BODY), REMINDER_SEED_NOTE],
    );
    await queryRunner.query(
      `INSERT INTO "audit_log" ("tenant_id", "actor_id", "service", "action", "entity_type", "entity_id",
              "revision", "reason", "detail", "at")
       SELECT p."tenant_id", NULL, 'migration', '${ACTION}', 'accounting_policy', p."id", p."version", p."notes",
              jsonb_build_object('migration', $1::text), p."approved_at"
         FROM "accounting_policies" p
        WHERE p."policy_kind"::text = '${KIND}' AND p."notes" = $2`,
      [NAME, REMINDER_SEED_NOTE],
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await removeHistory(queryRunner);
    await queryRunner.query(
      `DELETE FROM "accounting_policies" WHERE "policy_kind"::text = $1 AND "notes" = $2`,
      [KIND, REMINDER_SEED_NOTE],
    );
    await dropPolicyKind(queryRunner, KIND);
  }
}

/** The seed's history entries, deleted under a retention cutoff declared for this transaction only. */
async function removeHistory(queryRunner: QueryRunner): Promise<void> {
  const own = !queryRunner.isTransactionActive;
  if (own) await queryRunner.startTransaction();
  try {
    await queryRunner.query(
      `SELECT set_config('app.audit_retention_cutoff', 'infinity', true)`,
    );
    await queryRunner.query(
      `DELETE FROM "audit_log" WHERE "entity_type" = 'accounting_policy' AND "action" = $1
          AND "service" = 'migration' AND "detail" ->> 'migration' = $2`,
      [ACTION, NAME],
    );
    await queryRunner.query(
      `SELECT set_config('app.audit_retention_cutoff', '', true)`,
    );
    if (own) await queryRunner.commitTransaction();
  } catch (error) {
    if (own) await queryRunner.rollbackTransaction();
    throw error;
  }
}
