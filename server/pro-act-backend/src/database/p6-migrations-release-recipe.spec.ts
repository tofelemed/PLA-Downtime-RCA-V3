import { readFileSync } from 'fs';
import { join } from 'path';
import { MigrationInterface, QueryRunner } from 'typeorm';
import { CODE_LIBRARIES } from '../code-library/code-library-kind';
import { DropUnreadPolicyConfig1795300100000 } from './migrations/1795300100000-DropUnreadPolicyConfig';
import { DropLossCategoryAndFailureGroups1795300200000 } from './migrations/1795300200000-DropLossCategoryAndFailureGroups';
import { CostCodeCostColumns1795300500000 } from './migrations/1795300500000-CostCodeCostColumns';
import { WorkReminderPolicy1795300600000 } from './migrations/1795300600000-WorkReminderPolicy';

const MIGRATIONS: Array<[string, MigrationInterface]> = [
  [
    '1795300100000-DropUnreadPolicyConfig',
    new DropUnreadPolicyConfig1795300100000(),
  ],
  [
    '1795300200000-DropLossCategoryAndFailureGroups',
    new DropLossCategoryAndFailureGroups1795300200000(),
  ],
  ['1795300500000-CostCodeCostColumns', new CostCodeCostColumns1795300500000()],
  ['1795300600000-WorkReminderPolicy', new WorkReminderPolicy1795300600000()],
];

/** Runs `up` then `down` on a recording runner; returns every statement and its parameters. */
async function statementsOf(
  migration: MigrationInterface,
): Promise<Array<{ sql: string; params: unknown }>> {
  const seen: Array<{ sql: string; params: unknown }> = [];
  const runner = {
    isTransactionActive: true,
    query: (sql: string, params?: unknown) => {
      seen.push({ sql, params });
      return Promise.resolve([]);
    },
  } as unknown as QueryRunner;
  await migration.up(runner);
  await migration.down(runner);
  return seen;
}

/** db/README.md release recipe: the export runs migrations in schema `forge` and refuses bound parameters. */
describe('P6 migrations follow the db/ release recipe', () => {
  it.each(MIGRATIONS)('%s: no schema-qualified name in the source', (file) => {
    const source = readFileSync(
      join(__dirname, 'migrations', `${file}.ts`),
      'utf8',
    );
    expect(source).not.toMatch(/"public"\.|\bpublic\./);
  });

  it.each(MIGRATIONS)(
    '%s: up and down bind no query parameters',
    async (_file, migration) => {
      const statements = await statementsOf(migration);
      expect(statements.length).toBeGreaterThan(0);
      expect(statements.filter((s) => s.params !== undefined)).toEqual([]);
    },
  );

  it('DropLossCategoryAndFailureGroups rebuilds code_library_kind with the libraries the code knows, in order', async () => {
    const statements = await statementsOf(MIGRATIONS[1][1]);
    const created = statements
      .map((s) => s.sql)
      .filter((sql) => sql.startsWith('CREATE TYPE "code_library_kind"'));
    expect(created).toEqual([
      `CREATE TYPE "code_library_kind" AS ENUM(${CODE_LIBRARIES.map((l) => `'${l}'`).join(', ')})`,
      `CREATE TYPE "code_library_kind" AS ENUM('reason', 'impact', 'oee', 'failure', 'loss_category')`,
    ]);
  });

  it('WorkReminderPolicy inlines the kind rebuild (no catalog read, no shared helper) with the V001 kind order', async () => {
    const source = readFileSync(
      join(__dirname, 'migrations', '1795300600000-WorkReminderPolicy.ts'),
      'utf8',
    );
    expect(source).not.toContain("from '../policy-kind-enum'");
    const statements = (await statementsOf(MIGRATIONS[3][1])).map((s) => s.sql);
    expect(statements.some((sql) => /pg_enum|pg_indexes/.test(sql))).toBe(
      false,
    );
    const before =
      "'coverage_gate', 'source_authority', 'oee_policy', 'reconciliation_tolerance', 'valuation_basis', " +
      "'rca_policy', 'month_close', 'reconciliation_sla', 'loss_accounting'";
    expect(
      statements.filter((sql) =>
        sql.startsWith('CREATE TYPE "accounting_policy_kind"'),
      ),
    ).toEqual([
      `CREATE TYPE "accounting_policy_kind" AS ENUM(${before}, 'work_reminders')`,
      `CREATE TYPE "accounting_policy_kind" AS ENUM(${before})`,
    ]);
  });
});
