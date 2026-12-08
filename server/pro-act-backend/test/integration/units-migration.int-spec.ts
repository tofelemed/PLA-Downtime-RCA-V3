import { randomUUID } from 'crypto';
import { IntegrationHarness } from './harness';
import { revertThrough } from './support/migration-steps';

const PLANT_TOTAL_FLAG = 'UnitPlantTotalFlag1795200300000';
const LINE = ['POLY1', 'DRY1', 'EXT1', 'BAG1'] as const;
type LineUnit = (typeof LINE)[number];

/** One plant with the HDPE line POLY1 → DRY1 → Extruder1 → BAG1 (approved feed routes) and profiles on `profiled`. */
interface LineSeed {
  tenantId: string;
  units: Record<LineUnit, string>;
  profiled: LineUnit[];
  /** feed routes that ended before now (route index in the line, from 0 = POLY1 → DRY1) */
  endedRoutes?: number[];
}

/**
 * P5 Task 5.7a backfill (F01, decision 19, T7a.2): every unit counts in the plant total unless it feeds a unit with
 * an approved production profile — directly or through other units — along approved feed routes in force now.
 * Seeded before `UnitPlantTotalFlag1795200300000`, then migrated up. Test data only.
 */
describe('UnitPlantTotalFlag migration: off for units that feed a profiled unit', () => {
  const harness = new IntegrationHarness();
  const query = <T>(sql: string, params: unknown[] = []): Promise<T[]> =>
    harness.dataSource.query(sql, params);

  const line = (profiled: LineUnit[], endedRoutes: number[] = []): LineSeed => {
    const tenantId = randomUUID();
    const units = Object.fromEntries(
      LINE.map((code) => [code, randomUUID()]),
    ) as Record<LineUnit, string>;
    return { tenantId, units, profiled, endedRoutes };
  };
  const extruderOnly = line(['EXT1']);
  const extruderAndBagger = line(['EXT1', 'BAG1']);
  const endedFeed = line(['EXT1'], [1]);

  async function seed(plant: LineSeed): Promise<void> {
    const product = randomUUID();
    await query(
      `INSERT INTO "products" ("id", "name", "code") VALUES ($1, $2, $2)`,
      [product, `P-${product.slice(0, 8)}`],
    );
    for (const code of LINE) {
      await query(
        `INSERT INTO "units" ("id", "code", "name", "tenant_id") VALUES ($1, $2, $2, $3)`,
        [plant.units[code], code, plant.tenantId],
      );
    }
    for (const code of plant.profiled) {
      await query(
        `INSERT INTO "production_profiles" ("id", "tenant_id", "row_version", "unit_id", "product_id", "quantity_uom",
           "effective_from", "version", "state", "approved_at")
         VALUES ($1, $2, 1, $3, $4, 't', '2026-01-01T00:00:00Z', 1, 'approved', now())`,
        [randomUUID(), plant.tenantId, plant.units[code], product],
      );
    }
    for (let index = 0; index < LINE.length - 1; index += 1) {
      const ended = plant.endedRoutes?.includes(index) ?? false;
      await query(
        `INSERT INTO "plant_flow_routes" ("tenant_id", "row_version", "from_unit_id", "to_unit_id", "route_role",
           "effective_from", "effective_to", "version", "state", "approved_at")
         VALUES ($1, 1, $2, $3, 'feed', '2026-01-01T00:00:00Z', $4, 1, 'approved', now())`,
        [
          plant.tenantId,
          plant.units[LINE[index]],
          plant.units[LINE[index + 1]],
          ended ? '2026-06-01T00:00:00Z' : null,
        ],
      );
    }
  }

  async function flags(plant: LineSeed): Promise<Record<LineUnit, boolean>> {
    const rows = await query<{ code: LineUnit; counts: boolean }>(
      `SELECT "code", "counts_in_plant_total" AS "counts" FROM "units" WHERE "tenant_id" = $1`,
      [plant.tenantId],
    );
    return Object.fromEntries(
      rows.map((row) => [row.code, row.counts]),
    ) as Record<LineUnit, boolean>;
  }

  beforeAll(async () => {
    await harness.start();
    await revertThrough(harness, PLANT_TOTAL_FLAG);
    for (const plant of [extruderOnly, extruderAndBagger, endedFeed])
      await seed(plant);
    await harness.runMigrations();
  });
  afterAll(() => harness.stop());

  it('backfill on POLY1 → DRY1 → Extruder1 → BAG1 with a profile on Extruder1: Extruder1 and BAG1 on, POLY1 and DRY1 off', async () => {
    expect(await flags(extruderOnly)).toEqual({
      POLY1: false,
      DRY1: false,
      EXT1: true,
      BAG1: true,
    });
  });

  it('backfill with profiles on Extruder1 and BAG1: only BAG1 on; Extruder1 feeds a profiled unit, so it is off too (transitive rule, T7a.2)', async () => {
    expect(await flags(extruderAndBagger)).toEqual({
      POLY1: false,
      DRY1: false,
      EXT1: false,
      BAG1: true,
    });
  });

  it('a feed route that ended before now() does not turn a unit off', async () => {
    // DRY1 → Extruder1 ended: DRY1 and POLY1 no longer reach the profiled unit
    expect(await flags(endedFeed)).toEqual({
      POLY1: true,
      DRY1: true,
      EXT1: true,
      BAG1: true,
    });
  });

  it('UnitPlantTotalVersions (P5 review I7): each unit gets one approved version from 1970 with its flag', async () => {
    const rows = await query<{
      code: LineUnit;
      counts: boolean;
      state: string;
      version: number;
      from: Date;
      to: Date | null;
    }>(
      `SELECT u."code", v."counts_in_plant_total" AS "counts", v."state", v."version",
              v."effective_from" AS "from", v."effective_to" AS "to"
         FROM "unit_plant_total_versions" v JOIN "units" u ON u."id" = v."unit_id"
        WHERE v."tenant_id" = $1 ORDER BY u."code"`,
      [extruderOnly.tenantId],
    );
    const flagsNow = await flags(extruderOnly);
    expect(rows).toHaveLength(LINE.length);
    for (const row of rows) {
      expect(row).toMatchObject({ state: 'approved', version: 1, to: null });
      expect(row.from.toISOString()).toBe('1970-01-01T00:00:00.000Z');
      expect(row.counts).toBe(flagsNow[row.code]);
    }
  });

  it('down drops the column; up adds it again', async () => {
    await revertThrough(harness, PLANT_TOTAL_FLAG);
    const before = await query(
      `SELECT 1 FROM information_schema.columns WHERE table_name = 'units' AND column_name = 'counts_in_plant_total'`,
    );
    expect(before).toHaveLength(0);
    await harness.runMigrations();
    expect((await flags(extruderOnly)).POLY1).toBe(false);
  });
});
