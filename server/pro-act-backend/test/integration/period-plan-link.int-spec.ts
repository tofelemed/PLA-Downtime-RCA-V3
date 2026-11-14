import { periodPlanIdSql } from '../../src/close/period-plan-sql';
import { A, B } from './support/actuals-world';
import { DAY1, DAY2, DAY3 } from './support/plan-world';
import { ReconciliationWorld } from './support/reconciliation-world';

interface MonthBody {
  prerequisites: {
    pending: Array<{ periodId: string; planId: string | null }>;
  };
}

interface QueueBody {
  items: Array<{ periodId: string; planId: string | null; task: string }>;
  nextCursor: string | null;
}

/** Esfand 1405 (20 Feb – 20 Mar 2027) holds the world's 1 Mar 2027 periods; the tenant is Asia/Tehran. */
const MONTH = '1405-12';
const DAY_MS = 86_400_000;

const DECLARED_POLICY = {
  grain: 'shift',
  dayStart: '06:00',
  lossBasis: 'declared',
  targetSource: 'declared',
  accountingUnitId: null,
  stopsCrossCheck: true,
  identityTolerance: 0,
};

/**
 * UI review 36.1 / 37.2 (page 36 and 37 fix round, owner D21) on real Postgres. Unit A3 runs declared: its 1 Mar period
 * A has a declared target (OT planned 120 t), so the month close counts it and My work lists it, but no plan version
 * was selected for it. A3 has an approved plan on 2 Mar and a draft plan on 28 Feb, neither covering the period; the
 * month close Periods row and the My work row now carry the approved plan, so the period page opens under it
 * (`/plans/<plan>/periods/<period>`, as HDPE-TRAIN's declared days open under their unit's plan). A planned period
 * keeps its own plan, and a period whose unit has no plan stays without one. Test data only.
 */
describe('a declared period opens under its unit’s plan (UI review 36.1 / 37.2)', () => {
  const env = new ReconciliationWorld();
  let declared = '';
  let unitPlan = '';
  let draftPlan = '';
  let a1Plan = '';

  const planOf = async (periodId: string) => {
    const [row] = await env.rows<{ plan_id: string | null }>(
      `SELECT ${periodPlanIdSql('p')} AS plan_id FROM production_periods p WHERE p.id = $1`,
      [periodId],
    );
    return row.plan_id;
  };

  beforeAll(async () => {
    await env.start();
    const unit = env.world.unitA3;
    await env.rows(
      `UPDATE reason_codes SET default_oee_component = 'availability' WHERE id = $1`,
      [env.world.reasonR1],
    );
    await env.rows(
      `INSERT INTO accounting_policies (tenant_id, row_version, policy_kind, unit_id, scope_key, version, body,
              effective_from, approved_at)
       VALUES ($1, 1, 'loss_accounting', $2::uuid, $2, 1, $3::jsonb, '2026-01-01T00:00:00Z', now())`,
      [env.world.tenantA, unit, JSON.stringify(DECLARED_POLICY)],
    );
    unitPlan = (
      await env.approvedPlan(unit, {
        name: 'A3 plan of 2 Mar',
        validFrom: DAY2,
        validTo: DAY3,
      })
    ).id;
    draftPlan = (
      await env.createPlan({
        name: 'A3 draft of 28 Feb',
        unitId: unit,
        validFrom: '2027-02-28T02:30:00Z',
        validTo: DAY1,
      })
    ).id;
    await env.materialize([unit]);
    declared = await env.periodId(unit, A);
    await env.outputEvent(unit, A, B, '300');
    await env
      .post('production-events', {
        unitId: unit,
        startTime: A,
        endTime: B,
        physicalType: 'production_loss',
        reasonCodeId: env.world.reasonR1,
        declaredFigures: {
          planned: 120,
          actual: 112.5,
          shortfall: 7.5,
          sourceStatus: 'CONFIRMED',
        },
      })
      .expect(201);
    await env.settle();
    const [a1] = await env.rows<{ plan_id: string }>(
      `SELECT v.plan_id::text AS plan_id FROM production_periods p
         JOIN plan_versions v ON v.id = p.selected_plan_version_id WHERE p.id = $1`,
      [env.periodA1],
    );
    a1Plan = a1.plan_id;
  });
  afterAll(() => env.stop());

  it('the declared period has no plan version of its own, and its unit’s plans do not cover it', async () => {
    const [period] = await env.rows<{ selected: string | null }>(
      `SELECT selected_plan_version_id::text AS selected FROM production_periods WHERE id = $1`,
      [declared],
    );
    expect(period.selected).toBeNull();
    expect(unitPlan).not.toBe(draftPlan);
  });

  it('the rule: the selected plan, else the unit’s approved plan before a nearer draft; none for a unit without a plan', async () => {
    expect(await planOf(env.periodA1)).toBe(a1Plan);
    expect(await planOf(declared)).toBe(unitPlan);
    await env.materialize([env.world.unitA2]);
    expect(await planOf(await env.periodId(env.world.unitA2, A))).toBeNull();
  });

  it('month close Periods (37.2): the declared period’s row carries its unit’s plan; planned rows keep theirs', async () => {
    const body = (await env.get(`month-closes/${MONTH}`).expect(200))
      .body as MonthBody;
    const byPeriod = new Map(
      body.prerequisites.pending.map((row) => [row.periodId, row.planId]),
    );
    expect(byPeriod.get(declared)).toBe(unitPlan);
    for (const id of [env.periodA1, env.periodB1, env.periodC1]) {
      expect(byPeriod.get(id)).toBe(a1Plan);
    }
  });

  it('My work (36.1): the declared period’s queue row carries its unit’s plan', async () => {
    // fixture: the queue lists ended periods of the last 62 days; move the declared period four days back
    const start = new Date(
      Math.floor(Date.now() / DAY_MS) * DAY_MS - 4 * DAY_MS,
    );
    await env.rows(
      `UPDATE production_periods SET utc_start = $2, utc_end = $3, local_date = $4::date WHERE id = $1`,
      [
        declared,
        start,
        new Date(start.getTime() + 8 * 3_600_000),
        start.toISOString().slice(0, 10),
      ],
    );
    const accountant = await env.scopedUser('production_accountant');
    const body = (
      await env.get('reconciliation-queue?limit=200', accountant).expect(200)
    ).body as QueueBody;
    const row = body.items.find((item) => item.periodId === declared);
    expect(row).toMatchObject({ planId: unitPlan });
    expect(row?.task).toBeDefined();
  });
});
