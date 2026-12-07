import { QueryRunner } from 'typeorm';

/**
 * Removes one value of `accounting_policy_kind` in a migration's `down` (Postgres cannot drop an enum
 * value): the kind's policy versions are deleted, then the type is rebuilt from the values that remain, in
 * their order. `addPolicyKind` is its mirror for `up`.
 */
export async function dropPolicyKind(
  queryRunner: QueryRunner,
  kind: string,
): Promise<void> {
  await queryRunner.query(
    `DELETE FROM "accounting_policies" WHERE "policy_kind"::text = $1`,
    [kind],
  );
  const values = await currentKinds(queryRunner);
  await rebuildPolicyKind(
    queryRunner,
    values.filter((value) => value !== kind),
  );
}

/**
 * Adds one value of `accounting_policy_kind` in a migration's `up` by rebuilding the type (the current values, in
 * their order, then `kind`), never with `ADD VALUE`: every runner applies pending migrations in one transaction,
 * and Postgres refuses to use, in that transaction, a value just added to a type committed earlier ("unsafe use
 * of new value"). A type created in this transaction may use its new value at once, so the same migration can
 * insert rows of the kind. A kind already present is left as it is.
 */
export async function addPolicyKind(
  queryRunner: QueryRunner,
  kind: string,
): Promise<void> {
  const values = await currentKinds(queryRunner);
  if (values.includes(kind)) return;
  await rebuildPolicyKind(queryRunner, [...values, kind]);
}

/** The labels of `accounting_policy_kind`, in their order. */
async function currentKinds(queryRunner: QueryRunner): Promise<string[]> {
  const rows = (await queryRunner.query(
    `SELECT e.enumlabel AS "value" FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid
      WHERE t.typname = 'accounting_policy_kind' ORDER BY e.enumsortorder`,
  )) as Array<{ value: string }>;
  return rows.map((row) => row.value);
}

/**
 * Recreates `accounting_policy_kind` with exactly `values` (rename, create, retype the column, drop the old type),
 * with the indexes and the unique constraint that name the column dropped first and recreated after.
 */
async function rebuildPolicyKind(
  queryRunner: QueryRunner,
  values: readonly string[],
): Promise<void> {
  const labels = values.map((value) => `'${value.replace(/'/g, "''")}'`);
  const dependents = await dropDependentIndexes(queryRunner);
  await queryRunner.query(
    `DROP INDEX "public"."IDX_accounting_policies_lookup"`,
  );
  await queryRunner.query(
    `ALTER TABLE "accounting_policies" DROP CONSTRAINT "UQ_accounting_policies_kind_scope_version"`,
  );
  await queryRunner.query(
    `ALTER TYPE "public"."accounting_policy_kind" RENAME TO "accounting_policy_kind_old"`,
  );
  await queryRunner.query(
    `CREATE TYPE "public"."accounting_policy_kind" AS ENUM(${labels.join(', ')})`,
  );
  await queryRunner.query(
    `ALTER TABLE "accounting_policies" ALTER COLUMN "policy_kind" TYPE "public"."accounting_policy_kind" ` +
      `USING "policy_kind"::"text"::"public"."accounting_policy_kind"`,
  );
  await queryRunner.query(`DROP TYPE "public"."accounting_policy_kind_old"`);
  await queryRunner.query(
    `CREATE INDEX "IDX_accounting_policies_lookup" ON "accounting_policies" ("tenant_id", "policy_kind", "unit_id", "effective_from")`,
  );
  await queryRunner.query(
    `ALTER TABLE "accounting_policies" ADD CONSTRAINT "UQ_accounting_policies_kind_scope_version" UNIQUE ("tenant_id", "policy_kind", "scope_key", "version")`,
  );
  for (const definition of dependents) await queryRunner.query(definition);
}

/**
 * Partial indexes whose predicate names the kind enum (the approval-inbox index) block retyping the column:
 * they are dropped, and their definitions returned so the caller can recreate them afterwards.
 */
async function dropDependentIndexes(
  queryRunner: QueryRunner,
): Promise<string[]> {
  const rows = (await queryRunner.query(
    `SELECT indexname AS "name", indexdef AS "definition" FROM pg_indexes
      WHERE tablename = 'accounting_policies' AND indexname = 'IDX_approval_inbox_accounting_policies'`,
  )) as Array<{ name: string; definition: string }>;
  for (const row of rows) {
    await queryRunner.query(`DROP INDEX "public"."${row.name}"`);
  }
  return rows.map((row) => row.definition);
}
