import { randomUUID } from 'crypto';
import { assetByCode } from '../../src/intake/adapters/mqtt/gateway/codes/code-lookups';
import { IntegrationHarness } from './harness';
import { revertThrough } from './support/migration-steps';
import { EventWorld, seedEventWorld } from './support/seed-event-world';

const MIGRATION = 'AssetUnitForeignKey1795400000000';

/**
 * P7 7.1 (F12): an asset needs a real unit of its plant. `assets.unit_id` is uuid with `FK_assets_unit` and
 * `tenant_id` is NOT NULL; the migration fills a missing tenant from the unit, stops on an orphan naming it, and
 * `down` restores varchar and nullable. Every case that reverts re-applies the migrations in `finally`.
 */
describe('assets need a unit of their plant (7.1, F12)', () => {
  const harness = new IntegrationHarness();
  let world: EventWorld;

  const query = <T>(sql: string, params: unknown[] = []) =>
    harness.dataSource.query<T[]>(sql, params);
  const insertAsset = async (row: {
    unit_id: string;
    tenant_id: string | null;
  }): Promise<string> => {
    const id = randomUUID();
    await query(
      `INSERT INTO assets (id, code, name, unit_id, tenant_id) VALUES ($1, $2, 'test asset', $3, $4)`,
      [id, `T-${id.slice(0, 8)}`, row.unit_id, row.tenant_id],
    );
    return id;
  };
  const deleteAsset = (id: string) =>
    query(`DELETE FROM assets WHERE id = $1`, [id]);
  const tenantOf = async (id: string) =>
    (
      await query<{ tenant_id: string | null }>(
        `SELECT tenant_id FROM assets WHERE id = $1`,
        [id],
      )
    )[0].tenant_id;
  const columnType = async (table: string, column: string) =>
    (
      await query<{ data_type: string }>(
        `SELECT data_type FROM information_schema.columns WHERE table_name = $1 AND column_name = $2`,
        [table, column],
      )
    )[0].data_type;
  const errorCodeOf = async (work: Promise<unknown>): Promise<string> => {
    const error = await work.then(
      () => null,
      (failure: unknown) => failure,
    );
    return (
      (error as { driverError?: { code?: string } } | null)?.driverError
        ?.code ?? 'none'
    );
  };

  beforeAll(async () => {
    await harness.start();
    world = await seedEventWorld(harness.dataSource);
  });
  afterAll(() => harness.stop());

  it('an asset needs a unit: a random unit id is 23503, a NULL tenant is 23502 (F12)', async () => {
    expect(
      await errorCodeOf(
        insertAsset({ unit_id: randomUUID(), tenant_id: world.tenantA }),
      ),
    ).toBe('23503');
    expect(
      await errorCodeOf(
        insertAsset({ unit_id: world.unitA1, tenant_id: null }),
      ),
    ).toBe('23502');
  });

  it('the gateway asset lookup reads uuid unit ids (P3 code-lookups)', async () => {
    const found = await assetByCode(
      harness.dataSource,
      { tenantId: world.tenantA, unitId: world.unitA1 },
      (
        await query<{ code: string }>(`SELECT code FROM assets WHERE id = $1`, [
          world.assetA1,
        ])
      )[0].code.toLowerCase(),
    );
    expect(found?.id).toBe(world.assetA1);
  });

  it('migration: tenant_id is backfilled from the unit; an orphan asset stops it with the id; down restores varchar and nullable', async () => {
    try {
      await revertThrough(harness, MIGRATION);
      expect(await columnType('assets', 'unit_id')).toBe('character varying');
      const orphan = await insertAsset({
        unit_id: randomUUID(),
        tenant_id: world.tenantA,
      });
      await expect(harness.runMigrations()).rejects.toThrow(
        `assets without a unit of their plant: ${orphan}`,
      );
      await deleteAsset(orphan);
      const nullTenant = await insertAsset({
        unit_id: world.unitA1,
        tenant_id: null,
      });
      await harness.runMigrations();
      expect(await tenantOf(nullTenant)).toBe(world.tenantA);
      expect(await columnType('assets', 'unit_id')).toBe('uuid');
    } finally {
      await harness.runMigrations();
    }
  });
});
