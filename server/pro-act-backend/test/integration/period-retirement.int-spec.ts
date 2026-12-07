import { DataSource } from 'typeorm';
import { ProductionPeriod } from '../../src/periods/entities/production-period.entity';
import { ActualsWorld } from './support/actuals-world';

interface PeriodRow {
  id: string;
  tenant_id: string;
  unit_id: string;
  utc_start: Date;
  utc_end: Date;
  local_date: string;
}

/** P4 4.3: retired periods keep their row but leave the current-periods view, repository reads and their window. */
describe('period retirement', () => {
  const env = new ActualsWorld();
  const q = <T = Record<string, unknown>>(
    sql: string,
    params: unknown[] = [],
  ) => env.rows<T>(sql, params);
  const periodsOf = (unitId: string) =>
    q<PeriodRow>(
      `SELECT id, tenant_id, unit_id, utc_start, utc_end, local_date::text AS local_date
         FROM current_production_periods WHERE unit_id = $1 ORDER BY utc_start`,
      [unitId],
    );

  beforeAll(async () => {
    await env.start();
    await env.approvedPlan(env.world.unitA1);
    await env.materialize([env.world.unitA1]);
  });
  afterAll(() => env.stop());

  it('a retired period is invisible to the view and to repository reads, and frees its window', async () => {
    const [p] = await periodsOf(env.world.unitA1);
    await q(
      `UPDATE production_periods SET retired_at = now(), retired_reason = 'test' WHERE id = $1`,
      [p.id],
    );
    expect(
      await q(`SELECT id FROM current_production_periods WHERE id = $1`, [
        p.id,
      ]),
    ).toEqual([]);
    expect(
      await env.app
        .get(DataSource)
        .manager.findOneBy(ProductionPeriod, { id: p.id }),
    ).toBeNull();
    await q(
      `INSERT INTO production_periods (tenant_id, row_version, unit_id, utc_start, utc_end, local_date, grain)
       VALUES ($1, 1, $2, $3, $4, $5, 'shift')`,
      [p.tenant_id, p.unit_id, p.utc_start, p.utc_end, p.local_date],
    );
    const sameStart = (await periodsOf(env.world.unitA1)).filter(
      (row) => row.utc_start.getTime() === p.utc_start.getTime(),
    );
    expect(sameStart).toHaveLength(1);
  });

  it('two current periods still may not overlap or share a start', async () => {
    const [p] = await periodsOf(env.world.unitA1);
    await expect(
      q(
        `INSERT INTO production_periods (tenant_id, row_version, unit_id, utc_start, utc_end, local_date)
         VALUES ($1, 1, $2, $3, $4, $5)`,
        [p.tenant_id, p.unit_id, p.utc_start, p.utc_end, p.local_date],
      ),
    ).rejects.toThrow(
      /UQ_production_periods_unit_start|EX_production_periods_unit_no_overlap/,
    );
  });
});
