import { randomUUID } from 'crypto';
import { addDays } from '../../src/domain/calendar/wall-clock';
import { PlanWorld } from './support/plan-world';

const UNIT_PERIOD_GRAINS = 'UnitPeriodGrains1795100200000';
const START = '2026-10-20';

/**
 * P4 4.2a (D-P4-2, A12): the `UnitPeriodGrains` backfill gives every unit the legacy rule accounts declared the grain
 * its periods were built with. Undo back past it, seed by raw SQL, migrate again. Test data only.
 */
describe('UnitPeriodGrains migration backfill (4.2a)', () => {
  const env = new PlanWorld();
  const unitB2 = randomUUID();

  const q = <T = Record<string, unknown>>(
    sql: string,
    params: unknown[] = [],
  ) => env.rows<T>(sql, params);
  const executed = async (name: string) =>
    (await q(`SELECT 1 FROM migrations WHERE name = $1`, [name])).length > 0;
  const rows = async (tenantId: string) =>
    (
      await q<{
        unit_id: string;
        from_date: string;
        grain: string;
        state: string;
      }>(
        `SELECT unit_id, to_char(from_date, 'YYYY-MM-DD') AS from_date, grain, state FROM unit_period_grains
          WHERE tenant_id = $1 ORDER BY unit_id = $2 DESC, unit_id, from_date`,
        [tenantId, env.world.unitA1],
      )
    ).map((row) => [row.unit_id, row.from_date, row.grain, row.state]);

  /** A declared version of the tenant, plant-wide, after its existing ones. */
  async function declaredVersion(
    tenantId: string,
    accountingUnitId: string | null,
  ): Promise<void> {
    const body = {
      grain: 'shift',
      lossBasis: 'declared',
      targetSource: 'declared',
      accountingUnitId,
    };
    await q(
      `INSERT INTO accounting_policies (tenant_id, row_version, policy_kind, unit_id, scope_key, version, body,
              effective_from, approved_at)
       SELECT $1, 1, 'loss_accounting', NULL, 'tenant',
              coalesce((SELECT max(version) FROM accounting_policies
                         WHERE tenant_id = $1 AND policy_kind = 'loss_accounting' AND scope_key = 'tenant'), 0) + 1,
              $2::jsonb, '2026-10-20T02:30:00Z', now()`,
      [tenantId, JSON.stringify(body)],
    );
  }

  /** Periods of a unit from 20 Oct: `shiftDays` days of three 8 h shifts, then 24 h days to 30 Oct. */
  async function periods(
    tenantId: string,
    unitId: string,
    shiftDays: number,
  ): Promise<void> {
    for (let day = 0; day < 10; day += 1) {
      const date = addDays(START, day);
      const dayStart = Date.parse(`${date}T02:30:00Z`);
      const pieces =
        day < shiftDays ? [0, 8, 16].map((h) => [h, h + 8]) : [[0, 24]];
      for (const [from, to] of pieces) {
        await q(
          `INSERT INTO production_periods (tenant_id, row_version, unit_id, utc_start, utc_end, local_date, grain)
           VALUES ($1, 1, $2, $3, $4, $5, $6)`,
          [
            tenantId,
            unitId,
            new Date(dayStart + from * 3_600_000),
            new Date(dayStart + to * 3_600_000),
            date,
            to - from >= 23 ? 'day' : 'shift',
          ],
        );
      }
    }
  }

  beforeAll(async () => {
    await env.start();
    while (await executed(UNIT_PERIOD_GRAINS)) {
      await env.harness.dataSource.undoLastMigration({ transaction: 'all' });
    }
    await declaredVersion(env.world.tenantA, env.world.unitA1);
    await periods(env.world.tenantA, env.world.unitA1, 7);
    await periods(env.world.tenantA, env.world.unitA2, 10);
    await declaredVersion(env.world.tenantB, null);
    await q(
      `INSERT INTO units (id, code, name, tenant_id, organization_id) VALUES ($1, $2, $2, $3, $4)`,
      [
        unitB2,
        `B2-${unitB2.slice(0, 6)}`,
        env.world.tenantB,
        env.world.organizationId,
      ],
    );
    await periods(env.world.tenantB, env.world.unitB1, 10);
    await periods(env.world.tenantB, unitB2, 10);
    await env.harness.runMigrations();
  });
  afterAll(() => env.stop());

  it('backfills the accounting unit: shift from its first declared date, day where its periods became daily', async () => {
    expect(await rows(env.world.tenantA)).toEqual([
      [env.world.unitA1, '2026-10-20', 'shift', 'approved'],
      [env.world.unitA1, '2026-10-27', 'day', 'approved'],
    ]);
  });

  it('a plant-wide declared version without an accounting unit backfills every unit with periods, in another tenant too (A12)', async () => {
    const sorted = [env.world.unitB1, unitB2].sort();
    expect(await rows(env.world.tenantB)).toEqual(
      sorted.map((unitId) => [unitId, '2026-10-20', 'shift', 'approved']),
    );
  });
});
