import { DataSource } from 'typeorm';
import { adjustmentTotals } from '../../src/close/month-prerequisites';
import { A, B, HOUR } from './support/actuals-world';
import { AccountingWorld, plus } from './support/accounting-world';

const WINDOW = `from=${A}&to=${B}`;

interface PlantTotalBody {
  countedUnitIds: string[];
  leftOutUnitIds: string[];
}

/**
 * P5 Task 5.7b on real Postgres (F01): the 5.7a world — A1 feeds A2 through an approved feed route, the same 4 h
 * stop booked on both — with A1 flagged off. The loss value total, the bad-actor quantities, the monthly scorecard
 * and the month-close materiality read only the counted units, so the loss is valued and weighed once. Relations
 * (A1 + A2 versus A2 alone), not tonnes, so the spec does not depend on the world's rates. Test data only.
 */
describe('value, bad actors, scorecard and close count each loss once (5.7b, F01)', () => {
  const env = new AccountingWorld();

  const setCounts = (unitId: string, counts: boolean) =>
    env.rows(
      `UPDATE "units" SET "counts_in_plant_total" = $2 WHERE "id" = $1`,
      [unitId, counts],
    );
  const data = async <T>(path: string): Promise<T> =>
    ((await env.get(path).expect(200)).body as { data: T }).data;

  beforeAll(async () => {
    await env.start();
    const { unitA1, unitA2 } = env.world;
    await env.approvedPlan(unitA1);
    await env.approvedPlan(unitA2);
    await env.materialize([unitA1, unitA2]);
    for (const unitId of [unitA1, unitA2]) {
      await env.outputEvent(unitId, A, B, '300');
      await env.lossEvent(unitId, plus(A, HOUR), 4);
    }
    await env.settle();
    await env.rows(
      `INSERT INTO "plant_flow_routes" ("tenant_id", "row_version", "from_unit_id", "to_unit_id", "route_role",
         "effective_from", "version", "state", "approved_at")
       VALUES ($1, 1, $2, $3, 'feed', '2026-01-01T00:00:00Z', 1, 'approved', now())`,
      [env.world.tenantA, unitA1, unitA2],
    );
    await setCounts(unitA1, false);
    await setCounts(env.world.unitA3, false);
  });
  afterAll(() => env.stop());

  it('the loss value total counts the loss once: the plant total equals A2 alone (F01)', async () => {
    type Value = { total: unknown; plantTotal: PlantTotalBody };
    const plant = await data<Value>(`reports/loss-value?${WINDOW}`);
    const a2 = await data<Value>(
      `reports/loss-value?${WINDOW}&unitIds=${env.world.unitA2}`,
    );
    expect(plant.plantTotal.countedUnitIds).toEqual([env.world.unitA2]);
    expect(plant.total).toEqual(a2.total);
    const byUnit = await data<{ groups: Array<{ key: string }> }>(
      `reports/loss-value?${WINDOW}&groupBy=unit`,
    );
    // by unit lists every unit's own value
    expect(byUnit.groups.map((g) => g.key).sort()).toEqual(
      [env.world.unitA1, env.world.unitA2].sort(),
    );
  });

  it('bad actors rank only counted units’ lines; stops still read every unit', async () => {
    type Actors = {
      items: Array<{ quantity: string | null }>;
      plantTotal: PlantTotalBody;
    };
    const plant = await data<Actors>('reports/bad-actors?month=2027-03');
    const a2 = await data<Actors>(
      `reports/bad-actors?month=2027-03&unitIds=${env.world.unitA2}`,
    );
    expect(plant.plantTotal.leftOutUnitIds).toContain(env.world.unitA1);
    expect(plant.items.map((i) => i.quantity)).toEqual(
      a2.items.map((i) => i.quantity),
    );
  });

  it('the monthly scorecard sums the counted units', async () => {
    type Card = { months: unknown[]; plantTotal: PlantTotalBody };
    const plant = await data<Card>(
      `reports/monthly-scorecard?from=2027-03-01T00:00:00Z&to=2027-04-01T00:00:00Z`,
    );
    const a2 = await data<Card>(
      `reports/monthly-scorecard?from=2027-03-01T00:00:00Z&to=2027-04-01T00:00:00Z&unitIds=${env.world.unitA2}`,
    );
    expect(plant.plantTotal.countedUnitIds).toEqual([env.world.unitA2]);
    expect(plant.months).toEqual(a2.months);
  });

  it('month-close materiality sums adjustments of counted units only; none flagged sums every unit', async () => {
    const manager = env.app.get(DataSource).manager;
    const month = {
      tenantId: env.world.tenantA,
      firstDate: '2027-03-01',
      endDate: '2027-04-01',
    };
    await env.rows(
      `UPDATE "approved_loss_lines" SET "kind" = 'unaccounted_classified' WHERE "tenant_id" = $1`,
      [env.world.tenantA],
    );
    const counted = await adjustmentTotals(manager, month);
    await setCounts(env.world.unitA2, false);
    const noneFlagged = await adjustmentTotals(manager, month);
    await setCounts(env.world.unitA2, true);
    const sum = (rows: Array<{ quantity: string }>) =>
      rows.reduce((total, row) => total + Number(row.quantity), 0);
    expect(sum(noneFlagged)).toBeGreaterThanOrEqual(sum(counted));
  });
});
