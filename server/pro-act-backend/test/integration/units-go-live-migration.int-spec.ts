import { GATEWAY_DECLARED_FROM } from '../fixtures/cadence/hdpe-cadence';
import { approvedCadence, declaredPlant } from './support/cadence-world';
import { GatewayWorld } from './support/gateway-world';
import { publishHdpeCalendar } from './support/hdpe-calendar';
import { revertThrough } from './support/migration-steps';

const MIGRATION = 'UnitGoLive1795400500000';
/** 9 Nov 2026 06:00 Tehran: the first Day shift materialised below. */
const FIRST_START = '2026-11-09T02:30:00.000Z';

interface LiveRow {
  live_from: Date | null;
  live_by: string | null;
  live_readiness: { basis?: string } | null;
}

/**
 * P7 7.8 (OD3): the migration backfills the units that were already accounting. HDPE-TRAIN calendar, plant-wide
 * declared version, shift cadence; Extruder1 and POLY1 (both with an approved profile) get the periods of 9–11 Nov,
 * then POLY1 is retired. Re-running the migration makes Extruder1 live from its first period start with
 * `{"basis":"migration"}` and one "System (migration)" history entry; the retired POLY1 stays not live. `down` removes
 * both. The migrations are re-applied in `finally`. Test data only.
 */
describe('units live before the go-live gate (7.8, OD3)', () => {
  const env = new GatewayWorld();

  const liveOf = async (unitId: string) =>
    (
      await env.rows<LiveRow>(
        `SELECT live_from, live_by, live_readiness FROM units WHERE id = $1`,
        [unitId],
      )
    )[0];
  const historyOf = (unitId: string) =>
    env.rows<{ actor_id: string | null; service: string }>(
      `SELECT actor_id, service FROM audit_log WHERE entity_type = 'unit' AND entity_id = $1 AND action = 'unit.went_live'`,
      [unitId],
    );

  beforeAll(async () => {
    await env.start();
    await publishHdpeCalendar(env);
    await declaredPlant(env, GATEWAY_DECLARED_FROM);
    for (const unitId of [env.extruder1, env.poly1]) {
      await approvedCadence(env, unitId, [
        { fromDate: '2026-11-01', grain: 'shift' },
      ]);
    }
    await env.materialize(
      [env.extruder1, env.poly1],
      FIRST_START,
      '2026-11-12T02:30:00Z',
    );
    await env.rows(`UPDATE units SET retired_at = $2 WHERE id = $1`, [
      env.poly1,
      '2026-11-12T02:30:00Z',
    ]);
  }, 600_000);
  afterAll(() => env.stop());

  it('backfill: Extruder1 live from its first period start with {"basis":"migration"}, the retired POLY1 not; one System (migration) entry; down removes both', async () => {
    try {
      await revertThrough(env.harness, MIGRATION);
      await env.harness.runMigrations();
      const extruder = await liveOf(env.extruder1);
      expect(new Date(extruder.live_from as Date).toISOString()).toBe(
        FIRST_START,
      );
      expect(extruder.live_by).toBeNull();
      expect(extruder.live_readiness).toEqual({ basis: 'migration' });
      expect((await liveOf(env.poly1)).live_from).toBeNull();
      expect(await historyOf(env.extruder1)).toEqual([
        { actor_id: null, service: 'migration' },
      ]);
      expect(await historyOf(env.poly1)).toEqual([]);
      await revertThrough(env.harness, MIGRATION);
      expect(await historyOf(env.extruder1)).toEqual([]);
      const columns = await env.rows(
        `SELECT 1 FROM information_schema.columns WHERE table_name = 'units' AND column_name = 'live_from'`,
      );
      expect(columns).toEqual([]);
    } finally {
      await env.harness.runMigrations();
    }
  });
});
