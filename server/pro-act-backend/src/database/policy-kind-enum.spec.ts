import { QueryRunner } from 'typeorm';
import { addPolicyKind, dropPolicyKind } from './policy-kind-enum';

const INBOX_INDEX =
  'CREATE INDEX "IDX_approval_inbox_accounting_policies" ON public.accounting_policies USING btree (tenant_id, created_at, id) WHERE (approved_at IS NULL)';

/** A runner that answers the enum and index reads and records every statement. */
function fakeRunner(labels: string[]) {
  const statements: string[] = [];
  const runner = {
    query: (sql: string): Promise<unknown> => {
      statements.push(sql.replace(/\s+/g, ' ').trim());
      if (sql.includes('FROM pg_enum'))
        return Promise.resolve(labels.map((value) => ({ value })));
      if (sql.includes('FROM pg_indexes'))
        return Promise.resolve([
          {
            name: 'IDX_approval_inbox_accounting_policies',
            definition: INBOX_INDEX,
          },
        ]);
      return Promise.resolve([]);
    },
  };
  return { runner: runner as unknown as QueryRunner, statements };
}

describe('accounting_policy_kind rebuild (F03)', () => {
  it('addPolicyKind rebuilds the type with the current labels then the new one, never ADD VALUE', async () => {
    const { runner, statements } = fakeRunner([
      'coverage_gate',
      'source_authority',
      'loss_accounting',
    ]);
    await addPolicyKind(runner, 'work_reminders');
    expect(statements.some((sql) => /ADD VALUE/i.test(sql))).toBe(false);
    const writes = statements.filter((sql) => !/^SELECT/.test(sql));
    expect(writes).toEqual([
      'DROP INDEX "public"."IDX_approval_inbox_accounting_policies"',
      'DROP INDEX "public"."IDX_accounting_policies_lookup"',
      'ALTER TABLE "accounting_policies" DROP CONSTRAINT "UQ_accounting_policies_kind_scope_version"',
      'ALTER TYPE "public"."accounting_policy_kind" RENAME TO "accounting_policy_kind_old"',
      `CREATE TYPE "public"."accounting_policy_kind" AS ENUM('coverage_gate', 'source_authority', 'loss_accounting', 'work_reminders')`,
      'ALTER TABLE "accounting_policies" ALTER COLUMN "policy_kind" TYPE "public"."accounting_policy_kind" USING "policy_kind"::"text"::"public"."accounting_policy_kind"',
      'DROP TYPE "public"."accounting_policy_kind_old"',
      'CREATE INDEX "IDX_accounting_policies_lookup" ON "accounting_policies" ("tenant_id", "policy_kind", "unit_id", "effective_from")',
      'ALTER TABLE "accounting_policies" ADD CONSTRAINT "UQ_accounting_policies_kind_scope_version" UNIQUE ("tenant_id", "policy_kind", "scope_key", "version")',
      INBOX_INDEX,
    ]);
  });

  it('addPolicyKind leaves a type that already has the kind as it is', async () => {
    const { runner, statements } = fakeRunner([
      'coverage_gate',
      'work_reminders',
    ]);
    await addPolicyKind(runner, 'work_reminders');
    expect(statements.filter((sql) => !/^SELECT/.test(sql))).toEqual([]);
  });

  it('dropPolicyKind deletes the kind’s versions and rebuilds the type without it', async () => {
    const { runner, statements } = fakeRunner([
      'coverage_gate',
      'work_reminders',
      'loss_accounting',
    ]);
    await dropPolicyKind(runner, 'work_reminders');
    expect(statements[0]).toBe(
      'DELETE FROM "accounting_policies" WHERE "policy_kind"::text = $1',
    );
    expect(statements).toContain(
      `CREATE TYPE "public"."accounting_policy_kind" AS ENUM('coverage_gate', 'loss_accounting')`,
    );
  });
});
