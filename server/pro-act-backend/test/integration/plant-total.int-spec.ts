import { A, B, HOUR } from './support/actuals-world';
import { AccountingWorld, plus } from './support/accounting-world';

interface PlantTotalBody {
  countedUnitIds: string[];
  leftOutUnitIds: string[];
  basis: 'flagged' | 'all_selected';
  countedFeedsCounted: string[];
  upstreamUnitIds: string[];
}

interface StatementReportBody {
  data: {
    total: ({ availability: string } & { plantTotal: PlantTotalBody }) | null;
    items: Array<{
      unitId: string;
      statement: { availability: string } | null;
    }>;
  };
}

const WINDOW = `from=${A}&to=${B}`;
const sorted = (ids: string[]) => [...ids].sort();

/**
 * P5 Task 5.7a on real Postgres (F01, decision 19): unit A1 feeds unit A2 through an approved feed route, both have
 * an approved plan and the same 4 h stop on shift A (A1 starves A2: one loss, booked on both units). With A1 flagged
 * off, the plant statement, loss tree, reconciliation trend, waterfall and OEE total count the loss once (A2's);
 * the statement rows and the OEE groups still list both units. A3 is off and has no periods. Test data only.
 */
describe('plant totals count each loss once (5.7a, F01)', () => {
  const env = new AccountingWorld();

  const setCountsInPlantTotal = (unitId: string, counts: boolean) =>
    env.rows(
      `UPDATE "units" SET "counts_in_plant_total" = $2 WHERE "id" = $1`,
      [unitId, counts],
    );

  const statement = async (query = '') =>
    (
      (await env.get(`reports/loss-statement?${WINDOW}${query}`).expect(200))
        .body as StatementReportBody
    ).data;

  /** Σ of one unit's period rows (the rows list every unit whatever the flag). */
  const unitAvailability = (
    body: StatementReportBody['data'],
    unitId: string,
  ): number =>
    body.items
      .filter((row) => row.unitId === unitId)
      .reduce((sum, row) => sum + Number(row.statement?.availability ?? 0), 0);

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
    await setCountsInPlantTotal(env.world.unitA3, false);
  });
  afterAll(() => env.stop());

  it('A1 feeds A2: the plant statement counts the loss once (F01)', async () => {
    await setCountsInPlantTotal(env.world.unitA1, false);
    const body = await statement();
    const a2 = unitAvailability(body, env.world.unitA2);
    expect(a2).toBeGreaterThan(0);
    expect(unitAvailability(body, env.world.unitA1)).toBeGreaterThan(0);
    expect(Number(body.total?.availability)).toBe(a2);
    expect(body.total?.plantTotal).toEqual({
      countedUnitIds: [env.world.unitA2],
      leftOutUnitIds: sorted([env.world.unitA1, env.world.unitA3]),
      basis: 'flagged',
      countedFeedsCounted: [],
      // fix wave 8: A1 feeds the counted A2; A3 has no route, so it is only left out
      upstreamUnitIds: [env.world.unitA1],
    });
  });

  it('review focus 2: a scope of off units sums the selected units and hides none (T7a.1)', async () => {
    const { unitA1, unitA3 } = env.world;
    const one = await statement(`&unitIds=${unitA1}`);
    expect(Number(one.total?.availability)).toBe(unitAvailability(one, unitA1));
    expect(one.total?.plantTotal).toEqual({
      countedUnitIds: [unitA1],
      leftOutUnitIds: [],
      basis: 'all_selected',
      countedFeedsCounted: [],
      upstreamUnitIds: [],
    });
    const two = await statement(`&unitIds=${unitA1}&unitIds=${unitA3}`);
    expect(Number(two.total?.availability)).toBe(unitAvailability(two, unitA1));
    expect(two.total?.plantTotal.leftOutUnitIds).toEqual([]);
    expect(two.total?.plantTotal.basis).toBe('all_selected');
  });

  it('the loss tree, the reconciliation trend, the waterfall and the OEE total follow the same units; the unit rows still list both (M5: the tree too)', async () => {
    const { unitA1, unitA2 } = env.world;
    type Tree = {
      data: {
        groups: Array<{ key: string }>;
        totals: Array<{ amount: string | null }>;
        plantTotal: PlantTotalBody;
      };
    };
    const tree = async (query: string) =>
      (
        (await env.get(`reports/loss-tree?${WINDOW}${query}`).expect(200))
          .body as Tree
      ).data;
    // M5: grouped by unit the tree lists every unit (as loss value), its totals still sum the counted units
    const byUnit = await tree('&groupBy=unit');
    expect(byUnit.plantTotal.countedUnitIds).toEqual([unitA2]);
    expect(byUnit.groups.map((g) => g.key).sort()).toEqual(
      [unitA1, unitA2].sort(),
    );
    const byReason = await tree('&groupBy=reason');
    expect(byUnit.totals.map((t) => t.amount)).toEqual(
      byReason.totals.map((t) => t.amount),
    );
    for (const path of ['reconciliation-trend', 'scope-waterfall', 'oee']) {
      const body = (await env.get(`reports/${path}?${WINDOW}`).expect(200))
        .body as { data: { plantTotal: PlantTotalBody } };
      expect([path, body.data.plantTotal.countedUnitIds]).toEqual([
        path,
        [unitA2],
      ]);
    }
    const oee = (await env.get(`reports/oee?${WINDOW}`).expect(200)).body as {
      data: { total: unknown };
    };
    const a2Only = (
      await env.get(`reports/oee?${WINDOW}&unitIds=${unitA2}`).expect(200)
    ).body as { data: { total: unknown } };
    expect(oee.data.total).toEqual(a2Only.data.total);
    const rows = await statement();
    expect(new Set(rows.items.map((row) => row.unitId))).toEqual(
      new Set([unitA1, unitA2]),
    );
  });

  it('P5 review I1: the OEE day groups sum the same counted units as the total; unit groups keep both units', async () => {
    const { unitA1, unitA2 } = env.world;
    interface OeeBody {
      data: {
        groups: Array<{ key: string; metrics: unknown }>;
        total: unknown;
      };
    }
    const oee = async (query: string) =>
      (
        (await env.get(`reports/oee?${WINDOW}${query}`).expect(200))
          .body as OeeBody
      ).data;
    const byDay = await oee('&groupBy=day');
    expect(byDay.groups).toHaveLength(1);
    expect(byDay.groups[0].metrics).toEqual(byDay.total);
    const a2Day = await oee(`&groupBy=day&unitIds=${unitA2}`);
    expect(byDay.groups[0].metrics).toEqual(a2Day.groups[0].metrics);
    const byUnit = await oee('&groupBy=unit');
    expect(new Set(byUnit.groups.map((g) => g.key))).toEqual(
      new Set([unitA1, unitA2]),
    );
  });

  it('two counted units joined by a feed route are named in countedFeedsCounted (S-c)', async () => {
    await setCountsInPlantTotal(env.world.unitA1, true);
    const body = await statement();
    expect(body.total?.plantTotal).toMatchObject({
      basis: 'flagged',
      countedFeedsCounted: [env.world.unitA1],
    });
    expect(Number(body.total?.availability)).toBe(
      unitAvailability(body, env.world.unitA1) +
        unitAvailability(body, env.world.unitA2),
    );
  });
});
