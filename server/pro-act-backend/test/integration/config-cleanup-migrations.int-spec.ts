import { randomUUID } from 'crypto';
import { IntegrationHarness } from './harness';
import { revertThrough } from './support/migration-steps';
import { schemaProbe } from './support/schema-probe';

/**
 * P6 configuration cleanup migrations: each case reverts through its migration, asserts, and runs up again. The later
 * migrations (WorkReminderPolicy onwards) are in config-cleanup-migrations-later.int-spec.ts (P4 review #12).
 */
describe('P6 config cleanup migrations', () => {
  const harness = new IntegrationHarness();

  beforeAll(async () => {
    await harness.start();
  });

  afterAll(async () => {
    await harness.stop();
  });

  const {
    query,
    columnExists,
    tableExists,
    constraintExists,
    enumValues,
    rowCount,
  } = schemaProbe(harness);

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

  const LEGACY_FIELDS = 'DropUnitProductLegacyFields1795300300000';

  async function legacyColumns(): Promise<boolean[]> {
    return [
      await columnExists('units', 'capacity'),
      await columnExists('units', 'unit_of_measure'),
      await columnExists('units', 'ideal_cycle_time'),
      await columnExists('products', 'uom'),
      await columnExists('products', 'standard_rate'),
    ];
  }

  async function insertUnit(uom: string | null): Promise<string> {
    const id = randomUUID();
    await query(
      `INSERT INTO "units" ("id", "code", "name", "tenant_id", "unit_of_measure") VALUES ($1, $2, $2, $3, $4)`,
      [id, `U-${id.slice(0, 8)}`, randomUUID(), uom],
    );
    return id;
  }

  async function insertProduct(uom: string | null): Promise<string> {
    const id = randomUUID();
    await query(
      `INSERT INTO "products" ("id", "name", "code", "uom") VALUES ($1, $2, $2, $3)`,
      [id, `P-${id.slice(0, 8)}`, uom],
    );
    return id;
  }

  async function insertProfile(
    unitId: string,
    productId: string,
    quantityUom: string | null,
  ): Promise<string> {
    const id = randomUUID();
    const approved = quantityUom !== null;
    await query(
      `INSERT INTO "production_profiles" ("id", "tenant_id", "row_version", "unit_id", "product_id", "quantity_uom",
         "effective_from", "version", "state", "approved_at")
       VALUES ($1, $2, 1, $3, $4, $5, '2026-01-01T00:00:00Z', 1, $6, $7)`,
      [
        id,
        randomUUID(),
        unitId,
        productId,
        quantityUom,
        approved ? 'approved' : 'draft',
        approved ? new Date() : null,
      ],
    );
    return id;
  }

  async function valueOf(
    table: string,
    column: string,
    id: string,
  ): Promise<string | null> {
    const [row] = await query<{ value: string | null }>(
      `SELECT "${column}"::text AS "value" FROM "${table}" WHERE "id" = $1`,
      [id],
    );
    return row.value;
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

  it('DropUnitProductLegacyFields: up copies a legacy unit of measure into an unset profile and drops the five columns; down restores them from the profiles', async () => {
    expect(await legacyColumns()).toEqual([false, false, false, false, false]);
    await revertThrough(harness, LEGACY_FIELDS);
    expect(await legacyColumns()).toEqual([true, true, true, true, true]);
    const extruder = await insertUnit('t');
    const noProfile = await insertUnit('t');
    const graded = await insertProduct('t');
    const ungraded = await insertProduct(null);
    await insertProfile(extruder, graded, 't');
    const draft = await insertProfile(extruder, ungraded, null);
    await harness.runMigrations();
    expect(await legacyColumns()).toEqual([false, false, false, false, false]);
    expect(await valueOf('production_profiles', 'quantity_uom', draft)).toBe(
      't',
    );
    await revertThrough(harness, LEGACY_FIELDS);
    expect(await valueOf('units', 'unit_of_measure', extruder)).toBe('t');
    expect(await valueOf('units', 'unit_of_measure', noProfile)).toBeNull();
    expect(await valueOf('products', 'uom', graded)).toBe('t');
    expect(await valueOf('products', 'uom', ungraded)).toBe('t');
    expect(await valueOf('units', 'capacity', extruder)).toBeNull();
    await harness.runMigrations();
    expect(await legacyColumns()).toEqual([false, false, false, false, false]);
  });

  it('DropUnitProductLegacyFields: a legacy unit of measure that disagrees with its profile stops the migration, naming both values', async () => {
    await revertThrough(harness, LEGACY_FIELDS);
    const unit = await insertUnit('t');
    const product = await insertProduct(null);
    const profile = await insertProfile(unit, product, 'kg');
    await expect(harness.runMigrations()).rejects.toThrow(
      /DropUnitProductLegacyFields refused[\s\S]*profile quantity unit kg vs legacy t/,
    );
    expect(await legacyColumns()).toEqual([true, true, true, true, true]);
    expect(await valueOf('production_profiles', 'quantity_uom', profile)).toBe(
      'kg',
    );
    await query(`UPDATE "units" SET "unit_of_measure" = NULL WHERE "id" = $1`, [
      unit,
    ]);
    await harness.runMigrations();
    expect(await legacyColumns()).toEqual([false, false, false, false, false]);
  });

  it('DropUnitProductLegacyFields: up records the unit capacity and product standard rate on a profile without legacy values', async () => {
    await revertThrough(harness, LEGACY_FIELDS);
    const unit = await insertUnit('t');
    const product = await insertProduct('t');
    await query(`UPDATE "units" SET "capacity" = 28 WHERE "id" = $1`, [unit]);
    await query(`UPDATE "products" SET "standard_rate" = 410 WHERE "id" = $1`, [
      product,
    ]);
    const profile = await insertProfile(unit, product, 't');
    await harness.runMigrations();
    const [held] = await query<{ capacity: string; standardRate: string }>(
      `SELECT "legacy_values"->>'capacity' AS "capacity", "legacy_values"->>'standardRate' AS "standardRate"
         FROM "production_profiles" WHERE "id" = $1`,
      [profile],
    );
    expect(held).toEqual({ capacity: '28.0000', standardRate: '410.0000' });
    expect(await legacyColumns()).toEqual([false, false, false, false, false]);
  });

  it('DropUnitProductLegacyFields: a unit capacity that disagrees with the profile legacy values stops the migration (6.4c refusal kept)', async () => {
    await revertThrough(harness, LEGACY_FIELDS);
    const unit = await insertUnit('t');
    const product = await insertProduct('t');
    const profile = await insertProfile(unit, product, 't');
    await query(
      `UPDATE "production_profiles" SET "legacy_values" = '{"capacity": "28"}'::jsonb WHERE "id" = $1`,
      [profile],
    );
    await query(`UPDATE "units" SET "capacity" = 30 WHERE "id" = $1`, [unit]);
    await expect(harness.runMigrations()).rejects.toThrow(
      /DropUnitProductLegacyFields refused[\s\S]*vs unit capacity 30/,
    );
    expect(await legacyColumns()).toEqual([true, true, true, true, true]);
    await query(`UPDATE "units" SET "capacity" = NULL WHERE "id" = $1`, [unit]);
    await harness.runMigrations();
    expect(await legacyColumns()).toEqual([false, false, false, false, false]);
  });

  it('CostCodeCostColumns: up drops the three cost columns and the impact_to_valuation rules and kind; down restores the columns and the enum value', async () => {
    const costColumns = async () => [
      await columnExists('impact_codes', 'cost_per_unit'),
      await columnExists('impact_codes', 'cost_per_hour'),
      await columnExists('impact_codes', 'cost_basis'),
    ];
    const kept = [
      'reason_to_oee',
      'reason_to_schedule_class',
      'reason_to_impact',
    ];
    expect(await costColumns()).toEqual([false, false, false]);
    expect(await enumValues('code_mapping_rule_kind')).toEqual(kept);
    await revertThrough(harness, 'CostCodeCostColumns1795300500000');
    expect(await costColumns()).toEqual([true, true, true]);
    expect(await enumValues('code_mapping_rule_kind')).toEqual([
      ...kept,
      'impact_to_valuation',
    ]);
    const ruleId = randomUUID();
    await query(
      `INSERT INTO "code_mapping_rules" ("id", "tenant_id", "row_version", "rule_kind", "source_code_id", "target_value", "version", "effective_from")
       VALUES ($1, $2, 1, 'impact_to_valuation', $3, '4200', 1, now())`,
      [ruleId, randomUUID(), randomUUID()],
    );
    await harness.runMigrations();
    expect(await rowCount('code_mapping_rules', ruleId)).toBe(0);
    expect(await costColumns()).toEqual([false, false, false]);
    expect(await enumValues('code_mapping_rule_kind')).toEqual(kept);
  });
});
