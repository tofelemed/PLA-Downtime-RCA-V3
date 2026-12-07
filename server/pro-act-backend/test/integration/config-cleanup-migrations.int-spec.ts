import { randomUUID } from 'crypto';
import { IntegrationHarness } from './harness';
import { revertThrough } from './support/migration-steps';

/** P6 configuration cleanup migrations: each case reverts through its migration, asserts, and runs up again. */
describe('P6 config cleanup migrations', () => {
  const harness = new IntegrationHarness();

  beforeAll(async () => {
    await harness.start();
  });

  afterAll(async () => {
    await harness.stop();
  });

  const query = <T>(sql: string, params: unknown[] = []): Promise<T[]> =>
    harness.dataSource.query(sql, params);

  async function columnExists(table: string, column: string): Promise<boolean> {
    const rows = await query(
      `SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1 AND column_name = $2`,
      [table, column],
    );
    return rows.length > 0;
  }

  async function tableExists(table: string): Promise<boolean> {
    const rows = await query(
      `SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = $1`,
      [table],
    );
    return rows.length > 0;
  }

  async function constraintExists(
    table: string,
    name: string,
  ): Promise<boolean> {
    const rows = await query(
      `SELECT 1 FROM pg_constraint c JOIN pg_class t ON t.oid = c.conrelid WHERE t.relname = $1 AND c.conname = $2`,
      [table, name],
    );
    return rows.length > 0;
  }

  async function enumValues(type: string): Promise<string[]> {
    const rows = await query<{ value: string }>(
      `SELECT e.enumlabel AS "value" FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid
        WHERE t.typname = $1 ORDER BY e.enumsortorder`,
      [type],
    );
    return rows.map((row) => row.value);
  }

  async function rowCount(table: string, id: string): Promise<number> {
    const rows = await query(`SELECT 1 FROM "${table}" WHERE "id" = $1`, [id]);
    return rows.length;
  }

  async function insertRuleWithVersionAndRun(kind: string): Promise<string> {
    const [tenantId, ruleId, userId] = [
      randomUUID(),
      randomUUID(),
      randomUUID(),
    ];
    const definition = JSON.stringify({ when: { all: [] }, then: [] });
    await query(
      `INSERT INTO "rules" ("id", "tenant_id", "row_version", "kind", "name", "state", "active_version")
       VALUES ($1, $2, 1, $3, 'removed kind', 'active', 1)`,
      [ruleId, tenantId, kind],
    );
    await query(
      `INSERT INTO "rule_versions" ("tenant_id", "row_version", "rule_id", "version", "definition", "origin", "approved_by", "effective_from")
       VALUES ($1, 1, $2, 1, $3::jsonb, 'activation', $4, now())`,
      [tenantId, ruleId, definition, userId],
    );
    await query(
      `INSERT INTO "rule_runs" ("tenant_id", "row_version", "rule_id", "definition", "sample_scope", "results", "ran_at")
       VALUES ($1, 1, $2, $3::jsonb, '{}'::jsonb, '{}'::jsonb, now())`,
      [tenantId, ruleId, definition],
    );
    return ruleId;
  }

  it('DropUnreadPolicyConfig: up removes yield_factor and the two rule kinds (with their versions and runs); down restores the column, its CHECK and the enum values', async () => {
    expect(await columnExists('plant_flow_routes', 'yield_factor')).toBe(false);
    expect(await enumValues('rule_kind')).toEqual([
      'coding_default',
      'rca_trigger_hint',
    ]);
    await revertThrough(harness, 'DropUnreadPolicyConfig1795300100000');
    expect(await columnExists('plant_flow_routes', 'yield_factor')).toBe(true);
    expect(
      await constraintExists(
        'plant_flow_routes',
        'CHK_plant_flow_routes_yield',
      ),
    ).toBe(true);
    expect(await enumValues('rule_kind')).toEqual([
      'coding_default',
      'status_derivation',
      'rca_trigger_hint',
      'validation',
    ]);
    const ruleId = await insertRuleWithVersionAndRun('validation');
    await harness.runMigrations();
    expect(await rowCount('rules', ruleId)).toBe(0);
    expect(await columnExists('plant_flow_routes', 'yield_factor')).toBe(false);
  });

  it('DropLossCategoryAndFailureGroups: down recreates both tables, their FKs and loss_lines.loss_category_def_id', async () => {
    const state = async () => [
      await tableExists('loss_category_defs'),
      await tableExists('failure_code_groups'),
      await columnExists('loss_lines', 'loss_category_def_id'),
    ];
    expect(await state()).toEqual([false, false, false]);
    expect(await enumValues('code_library_kind')).not.toEqual(
      expect.arrayContaining(['loss_category']),
    );
    await revertThrough(
      harness,
      'DropLossCategoryAndFailureGroups1795300200000',
    );
    expect(await state()).toEqual([true, true, true]);
    expect(
      await constraintExists(
        'loss_category_defs',
        'FK_4e8e4ce35034eb1201676740eeb',
      ),
    ).toBe(true);
    expect(
      await constraintExists(
        'failure_code_groups',
        'FK_2a89de98b2b8da866bdeb4ae537',
      ),
    ).toBe(true);
    expect(await enumValues('code_library_kind')).toEqual(
      expect.arrayContaining(['loss_category', 'failure']),
    );
    await harness.runMigrations();
    expect(await state()).toEqual([false, false, false]);
  });
});
