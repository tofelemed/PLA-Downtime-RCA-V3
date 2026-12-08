import { randomUUID } from 'crypto';
import { Dec } from '../../src/domain/actuals/decimal';
import { DataSource } from 'typeorm';
import { adjustmentTotals } from '../../src/close/month-prerequisites';
import { A, B, HOUR } from './support/actuals-world';
import { plus } from './support/accounting-world';
import { ReconciliationWorld } from './support/reconciliation-world';
import { signToken } from './support/test-app';

const WINDOW = `from=${A}&to=${B}`;
/** t of the inventory bridge each approved shift carries (a month-close materiality adjustment) */
const BRIDGE = 10;

interface PlantTotalBody {
  countedUnitIds: string[];
  leftOutUnitIds: string[];
}

/**
 * P5 Task 5.7b on real Postgres (F01): the 5.7a world — A1 feeds A2 through an approved feed route, the same 4 h
 * stop booked on both — with A1 flagged off. Shift A of both units is approved (every candidate rejected, one manual
 * line of the gap with its own reason code per unit), so bad actors and the month-close materiality read real approved
 * lines (P5 review I3). The loss value total, the bad-actor quantities, the monthly scorecard and the materiality read
 * only the counted units, so the loss is valued and weighed once. Relations (A1 + A2 versus A2 alone), not tonnes, so
 * the spec does not depend on the world's rates. Test data only.
 */
describe('value, bad actors, scorecard and close count each loss once (5.7b, F01)', () => {
  const env = new ReconciliationWorld();
  let accountant = '';

  /**
   * Approves the unit's shift A: the stop's availability candidate explains the gap less a 10 t inventory bridge (its
   * asset makes it a bad actor; the bridge is a month-close adjustment), the other candidates are rejected; submitted
   * by a production accountant (only production accounting enters bridges), approved by approver.
   */
  const approveShiftA = async (unitId: string) => {
    const periodId = await env.periodId(unitId, A);
    const draft = await env.view(periodId);
    const stop = draft.candidates.find((c) => c.kind === 'availability');
    const lines = draft.candidates.map((c) =>
      c === stop
        ? {
            action: 'adjust',
            autoKey: c.autoKey,
            quantity: new Dec(draft.slices[0].gap ?? '0')
              .minus(BRIDGE)
              .toString(),
            reason: 'the stop explains the shift',
          }
        : { action: 'reject', autoKey: c.autoKey, reason: 'not the cause' },
    );
    const bridge = {
      action: 'manual',
      sliceId: draft.slices[0].sliceId,
      kind: 'bridge',
      quantity: String(BRIDGE),
      missingEvent: true,
      reasonCodeId: await env.reasonCode(`I3-${unitId.slice(0, 6)}`),
      classification: 'inventory',
      evidenceType: 'movement_record',
      evidenceRef: 'silo stock movement',
      reason: 'verified in-process inventory increase',
    };
    await env
      .saveLines(draft, [...lines, bridge], accountant, periodId)
      .expect(200);
    const saved = await env.view(periodId);
    expect(stop).toBeDefined();
    expect(saved.slices[0].residual).toBe('0');
    await env.submit(saved, accountant, periodId).expect(200);
    await env
      .approve(await env.view(periodId), env.approver, periodId)
      .expect(200);
  };
  /** A tenant-wide production accountant of tenant A (SME R8: only production accounting enters bridge lines). */
  const productionAccountant = async () => {
    const id = randomUUID();
    await env.rows(
      `INSERT INTO users (id, name, email, password_hash, role, tenant_id) VALUES ($1, 'accountant', $2, 'x', 'Operator', $3)`,
      [id, `${id}@test.local`, env.world.tenantA],
    );
    await env.rows(
      `INSERT INTO user_scopes (tenant_id, user_id, scope_kind, scope_id, role, row_version)
       VALUES ($1, $2, 'tenant', $1, 'production_accountant', 1)`,
      [env.world.tenantA, id],
    );
    return signToken(env.app, {
      userId: id,
      tenantId: env.world.tenantA,
      role: 'Operator',
    });
  };
  const asset = async (unitId: string, code: string) => {
    const id = randomUUID();
    await env.rows(
      `INSERT INTO "assets" ("id", "code", "name", "unit_id", "tenant_id") VALUES ($1, $2, $2, $3, $4)`,
      [id, code, unitId, env.world.tenantA],
    );
    return id;
  };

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
    // the reconciliation world already planned and materialised A1 with output on every shift
    await env.approvedPlan(unitA2);
    await env.materialize([unitA2]);
    await env.outputEvent(unitA2, A, B, '300');
    for (const unitId of [unitA1, unitA2]) {
      await env.lossEvent(unitId, plus(A, HOUR), 4, {
        assetId: await asset(unitId, `I3-${unitId.slice(0, 6)}`),
      });
    }
    await env.settle();
    accountant = await productionAccountant();
    await approveShiftA(unitA1);
    await approveShiftA(unitA2);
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
    expect(plant.items.length).toBeGreaterThan(0);
    expect(plant.items.map((i) => i.quantity)).toEqual(
      a2.items.map((i) => i.quantity),
    );
    // I3: with A1 counted again the plant ranks more tonnes than A2 alone
    await setCounts(env.world.unitA1, true);
    const both = await data<Actors>('reports/bad-actors?month=2027-03');
    await setCounts(env.world.unitA1, false);
    const tonnes = (body: Actors) =>
      body.items.reduce((sum, i) => sum + Number(i.quantity ?? 0), 0);
    expect(tonnes(plant)).toBeGreaterThan(0);
    expect(tonnes(both)).toBeGreaterThan(tonnes(plant));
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
    const counted = await adjustmentTotals(manager, month);
    await setCounts(env.world.unitA2, false);
    const noneFlagged = await adjustmentTotals(manager, month);
    await setCounts(env.world.unitA2, true);
    const sum = (rows: Array<{ quantity: string }>) =>
      rows.reduce((total, row) => total + Number(row.quantity), 0);
    // I3: A2's bridge alone; with none flagged every unit's (A1 + A2)
    expect(sum(counted)).toBe(BRIDGE);
    expect(sum(noneFlagged)).toBe(2 * BRIDGE);
  });
});
