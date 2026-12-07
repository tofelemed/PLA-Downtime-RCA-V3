import { MigrationInterface, QueryRunner } from 'typeorm';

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

/** A SQL string literal: migrations bind no parameters (db/README.md release recipe). */
const lit = (value: string): string => `'${value.replace(/'/g, "''")}'`;

/** `accounting_policy_kind` in its order (V001 baseline), without and with the reminders kind. */
const KINDS_BEFORE = [
  'coverage_gate',
  'source_authority',
  'oee_policy',
  'reconciliation_tolerance',
  'valuation_basis',
  'rca_policy',
  'month_close',
  'reconciliation_sla',
  'loss_accounting',
];
const KINDS_AFTER = [...KINDS_BEFORE, KIND];

/**
 * Decision 26 (C08): the work and downtime reminder timings become the plant rule `work_reminders`. The kind is
 * added by rebuilding the enum (F03; never `ADD VALUE`), so this transaction may insert rows of it even on a
 * database whose enum was committed earlier. The statements are inlined, unqualified and literal (no bound
 * parameters, no catalog reads) so the db/ export runs them in schema `forge`; the shared `policy-kind-enum.ts`
 * helper stays as applied migrations use it. Every existing plant gets version 1 approved once with today's
 * timings, so no reminder changes (owner N2; no deployment sets a `NOTIFY_*` override, 6.0 STOP (d)), with one
 * "System (migration)" history entry each (D-P6-4). `down` removes those entries (under a retention cutoff:
 * `audit_log` is append-only), the rows, then the kind.
 */
export class WorkReminderPolicy1795300600000 implements MigrationInterface {
  name = NAME;

  public async up(queryRunner: QueryRunner): Promise<void> {
    await rebuildPolicyKind(queryRunner, KINDS_AFTER);
    await queryRunner.query(
      `INSERT INTO "accounting_policies" ("tenant_id", "row_version", "policy_kind", "unit_id", "scope_key",
              "version", "body", "effective_from", "approved_at", "approved_by", "notes")
       SELECT t."id", 1, '${KIND}'::accounting_policy_kind, NULL, 'tenant', 1, ${lit(JSON.stringify(DEFAULT_BODY))}::jsonb,
              now(), now(), NULL, ${lit(REMINDER_SEED_NOTE)}
         FROM "tenants" t
        WHERE NOT EXISTS (SELECT 1 FROM "accounting_policies" p
                           WHERE p."tenant_id" = t."id" AND p."policy_kind"::text = '${KIND}')`,
    );
    await queryRunner.query(
      `INSERT INTO "audit_log" ("tenant_id", "actor_id", "service", "action", "entity_type", "entity_id",
              "revision", "reason", "detail", "at")
       SELECT p."tenant_id", NULL, 'migration', '${ACTION}', 'accounting_policy', p."id", p."version", p."notes",
              jsonb_build_object('migration', ${lit(NAME)}::text), p."approved_at"
         FROM "accounting_policies" p
        WHERE p."policy_kind"::text = '${KIND}' AND p."notes" = ${lit(REMINDER_SEED_NOTE)}`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await removeHistory(queryRunner);
    // every version of the kind goes (the enum value cannot stay while rows use it)
    await queryRunner.query(
      `DELETE FROM "accounting_policies" WHERE "policy_kind"::text = '${KIND}'`,
    );
    await rebuildPolicyKind(queryRunner, KINDS_BEFORE);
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
      `DELETE FROM "audit_log" WHERE "entity_type" = 'accounting_policy' AND "action" = ${lit(ACTION)}
          AND "service" = 'migration' AND "detail" ->> 'migration' = ${lit(NAME)}`,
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

/**
 * Recreates `accounting_policy_kind` with exactly `values`, as `policy-kind-enum.ts` does (rename, create, retype
 * the column, drop the old type, with the lookup index and the unique constraint that name the column dropped
 * first and recreated after). The approval-inbox partial index (`approved_at IS NULL`, since `1794241400000`)
 * names neither the column nor the type, so it stays; `IDX_accounting_policies_pending` is rebuilt by the retype.
 */
async function rebuildPolicyKind(
  queryRunner: QueryRunner,
  values: readonly string[],
): Promise<void> {
  await queryRunner.query(`DROP INDEX "IDX_accounting_policies_lookup"`);
  await queryRunner.query(
    `ALTER TABLE "accounting_policies" DROP CONSTRAINT "UQ_accounting_policies_kind_scope_version"`,
  );
  await queryRunner.query(
    `ALTER TYPE "accounting_policy_kind" RENAME TO "accounting_policy_kind_old"`,
  );
  await queryRunner.query(
    `CREATE TYPE "accounting_policy_kind" AS ENUM(${values.map(lit).join(', ')})`,
  );
  await queryRunner.query(
    `ALTER TABLE "accounting_policies" ALTER COLUMN "policy_kind" TYPE "accounting_policy_kind" ` +
      `USING "policy_kind"::"text"::"accounting_policy_kind"`,
  );
  await queryRunner.query(`DROP TYPE "accounting_policy_kind_old"`);
  await queryRunner.query(
    `CREATE INDEX "IDX_accounting_policies_lookup" ON "accounting_policies" ("tenant_id", "policy_kind", "unit_id", "effective_from")`,
  );
  await queryRunner.query(
    `ALTER TABLE "accounting_policies" ADD CONSTRAINT "UQ_accounting_policies_kind_scope_version" UNIQUE ("tenant_id", "policy_kind", "scope_key", "version")`,
  );
}
