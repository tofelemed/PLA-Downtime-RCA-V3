import { A, B, HOUR, NEXT_DAY } from './support/actuals-world';
import { AccountingWorld, plus } from './support/accounting-world';
import { insertCadenceRows } from './support/cadence-world';

const POLICY = {
  lossBasis: 'declared',
  targetSource: 'declared',
  stopsCrossCheck: true,
  identityTolerance: 0,
};
/** P4 4.2b (D-P4-2): a unit is declared only with a PLA cadence row; the worlds' periods start 1 Mar 2027. */
const CADENCE_FROM = '2027-02-01';
/** D02: the reason's version with the availability default is in force before the worlds' periods. */
const CODE_FROM = '2027-01-01T00:00:00Z';

/**
 * Declared mode (spec §4.4) through a calculation run on real Postgres: with a unit `loss_accounting`
 * policy `lossBasis = declared`, the period's production loss event (window = the period) is loaded with
 * its OT figures and reason, the reason version's default OEE component in force at the event start sets the line kind, the stop gives no
 * line (only the cross-check figure) and no capacity ledger is written. Test data only.
 */
describe('declared-mode calculation run (spec §4.4)', () => {
  const env = new AccountingWorld();
  let periodId = '';
  let lossId = '';

  beforeAll(async () => {
    await env.start();
    const unit = env.world.unitA2;
    await env.approvedPlan(unit);
    await env.materialize([unit]);
    periodId = await env.periodId(unit, A);
    await env.newCodeVersion(
      env.world.reasonR1,
      { oeeComponent: 'availability' },
      CODE_FROM,
    );
    await env.rows(
      `INSERT INTO accounting_policies (tenant_id, row_version, policy_kind, unit_id, scope_key, version, body,
              effective_from, approved_at)
       VALUES ($1, 1, 'loss_accounting', $2::uuid, $2, 1, $3::jsonb, '2026-01-01T00:00:00Z', now())`,
      [env.world.tenantA, unit, JSON.stringify(POLICY)],
    );
    await insertCadenceRows(env, unit, [
      { fromDate: CADENCE_FROM, grain: 'shift' },
    ]);
    await env.outputEvent(unit, A, B, '300');
    await env.lossEvent(unit, plus(A, HOUR), 1, {
      reasonCodeId: env.world.reasonR1,
    });
    const created = await env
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
          uom: 't',
          sourceStatus: 'CONFIRMED',
        },
      })
      .expect(201);
    lossId = (created.body as { id: string }).id;
    await env.settle();
  });
  afterAll(() => env.stop());

  it('writes the declared shortfall as the plan ledger, no stop line, no capacity ledger', async () => {
    const body = await env.accounting(periodId);
    expect(body.data.run).toMatchObject({ status: 'validated' });
    expect(body.data.totals.map((t) => t.ledger)).toEqual(['plan']);
    const plan = env.totals(body, 'plan');
    expect(plan).toMatchObject({
      target: '120',
      actual: '112.5',
      gap: '7.5',
      attributed: '7.5',
      residual: '0',
      availability: '7.5',
    });
    expect(plan.flags).toContain('capacity_not_applicable');
    expect(plan.flags).toContain('stops_cross_check:90:t');
    const lines = body.data.lines.filter((l) => l.kind !== 'residual');
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({
      ledger: 'plan',
      kind: 'availability',
      quantity: '7.5',
      basis: 'declared',
      causeEventId: lossId,
    });
    expect(lines[0].evidence).toMatchObject([{ eventId: lossId, share: '1' }]);
  });
});

/**
 * D-P7-9 (7.7d): A3 feeds the declared unit A2 directly and stops for 1 h; A2 records no stop of its own. The stops
 * cross-check counts the hour A2 stood starved by A3 (90 t at the 90 t/h planning rate); a recorded A2 stop over the
 * same hour (the as-is twin) adds nothing: each second once. Before 7.7d the figure left derived time out. Test data only.
 */
describe('declared stops cross-check with derived starvation (7.7d)', () => {
  const env = new AccountingWorld();
  let periodId = '';
  const crossCheck = async () =>
    env
      .totals(await env.accounting(periodId), 'plan')
      .flags.filter((flag) => flag.startsWith('stops_cross_check:'));

  beforeAll(async () => {
    await env.start();
    const unit = env.world.unitA2;
    await env.approvedPlan(unit);
    await env.materialize([unit]);
    periodId = await env.periodId(unit, A);
    await env.newCodeVersion(
      env.world.reasonR1,
      { oeeComponent: 'availability' },
      CODE_FROM,
    );
    await env.rows(
      `INSERT INTO accounting_policies (tenant_id, row_version, policy_kind, unit_id, scope_key, version, body,
              effective_from, approved_at)
       VALUES ($1, 1, 'loss_accounting', $2::uuid, $2, 1, $3::jsonb, '2026-01-01T00:00:00Z', now())`,
      [env.world.tenantA, unit, JSON.stringify(POLICY)],
    );
    await insertCadenceRows(env, unit, [
      { fromDate: CADENCE_FROM, grain: 'shift' },
    ]);
    const route = await env
      .post('flow-routes', {
        fromUnitId: env.world.unitA3,
        toUnitId: unit,
        effectiveFrom: '2026-01-01T00:00:00Z',
      })
      .set('Idempotency-Key', 'dcc-route')
      .expect(201);
    await env
      .post(
        `flow-routes/${(route.body as { id: string }).id}/approve`,
        {},
        env.approver,
      )
      .set('Idempotency-Key', 'dcc-approve')
      .expect(200);
    await env.outputEvent(unit, A, B, '300');
    await env.lossEvent(env.world.unitA3, plus(A, 4 * HOUR), 1, {
      scheduleClass: 'unplanned',
    });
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
          uom: 't',
          sourceStatus: 'CONFIRMED',
        },
      })
      .expect(201);
    await env.settle();
    await env.recompute(periodId);
  });
  afterAll(() => env.stop());

  it("counts A3's hour once: stops_cross_check:90:t, and still 90 t with the as-is twin recorded on A2", async () => {
    expect(await crossCheck()).toEqual(['stops_cross_check:90:t']);
    await env.lossEvent(env.world.unitA2, plus(A, 4 * HOUR), 1, {
      reasonCodeId: env.world.reasonR1,
    });
    await env.settle();
    await env.recompute(periodId);
    expect(await crossCheck()).toEqual(['stops_cross_check:90:t']);
  });
});

/**
 * Declared mode on a unit with two approved profiles and no plan (spec D4): without the policy's
 * `accountingProductId` the period has no slice (`ambiguous_default_product`); once a version names it,
 * re-materializing the range re-resolves the slice-less period to one slice of that product (with its
 * approved profile) and the queued recompute books the declared figures. Test data only.
 */
describe('declared mode: the policy accounting product (two profiles, no plan)', () => {
  const env = new AccountingWorld();
  let periodId = '';

  const policy = (version: number, accountingProductId: string | null) =>
    env.rows(
      `INSERT INTO accounting_policies (tenant_id, row_version, policy_kind, unit_id, scope_key, version, body,
              effective_from, approved_at)
       VALUES ($1, 1, 'loss_accounting', $2::uuid, $2, $3, $4::jsonb, '2026-01-01T00:00:00Z', now())`,
      [
        env.world.tenantA,
        env.world.unitA1,
        version,
        JSON.stringify({ ...POLICY, accountingProductId }),
      ],
    );

  beforeAll(async () => {
    await env.start();
    await env.newCodeVersion(
      env.world.reasonR1,
      { oeeComponent: 'availability' },
      CODE_FROM,
    );
    await policy(1, null);
    await insertCadenceRows(env, env.world.unitA1, [
      { fromDate: CADENCE_FROM, grain: 'shift' },
    ]);
    await env.materialize([env.world.unitA1]);
    periodId = await env.periodId(env.world.unitA1, A);
  });
  afterAll(() => env.stop());

  it('two profiles and no accounting product: no slice, ambiguous_default_product', async () => {
    const detail = await env.detail(periodId);
    expect(detail.data.slices).toEqual([]);
    expect(detail.data.warnings.map((w) => w.code)).toContain(
      'ambiguous_default_product',
    );
  });

  it('the accounting product gives one slice and a validated run with the declared figures', async () => {
    await policy(2, env.products.p2);
    const again = await env.materialize([env.world.unitA1]);
    expect(again.created).toBe(0);
    const slices = await env.rows<{
      product_id: string;
      profile_id: string | null;
      window_from: Date;
      window_to: Date;
    }>(
      `SELECT product_id, profile_id, window_from, window_to FROM period_product_slices
        WHERE period_id = $1 AND superseded_at IS NULL`,
      [periodId],
    );
    expect(slices).toHaveLength(1);
    expect(slices[0].product_id).toBe(env.products.p2);
    expect(new Date(slices[0].window_from).toISOString()).toBe(A);
    expect(new Date(slices[0].window_to).toISOString()).toBe(B);
    const [profile] = await env.rows<{ id: string }>(
      `SELECT id FROM production_profiles WHERE unit_id = $1 AND product_id = $2 AND state = 'approved'`,
      [env.world.unitA1, env.products.p2],
    );
    expect(slices[0].profile_id).toBe(profile.id);

    await env
      .post('production-events', {
        unitId: env.world.unitA1,
        startTime: A,
        endTime: B,
        physicalType: 'production_loss',
        reasonCodeId: env.world.reasonR1,
        declaredFigures: {
          planned: 240,
          actual: 208,
          shortfall: 32,
          uom: 't',
          sourceStatus: 'CONFIRMED',
        },
      })
      .expect(201);
    await env.settle();
    const body = await env.accounting(periodId);
    expect(body.data.run).toMatchObject({ status: 'validated' });
    expect(env.totals(body, 'plan')).toMatchObject({
      target: '240',
      actual: '208',
      gap: '32',
      attributed: '32',
      residual: '0',
    });
  });
});

/**
 * 1 Mar 2027, the start of shift C (18:30Z): product P1 before, P2 after (a sequential campaign). Plan leaves stay
 * whole shift instances (a campaign inside a shift does not cut its leaf), so the switch sits on a shift boundary.
 */
const CAMPAIGN_SWITCH = '2027-03-01T18:30:00Z';

/**
 * Declared day with `targetSource = plan` (spec §4.4, P4 4.9 P06): unit A1 is planned per shift (three 8 h leaves at
 * 90 t/h, P1 in A and B, P2 in C) and accounts per day (PLA cadence day). The
 * day's declared slice carries the targets of that day's leaves of its own product only. Test data only.
 */
describe('declared day target from the day plan leaves of its product (P06)', () => {
  const env = new AccountingWorld();
  let periodId = '';

  beforeAll(async () => {
    await env.start();
    const unit = env.world.unitA1;
    await env.approvedPlan(unit, {
      basis: 'time',
      headerTarget: null,
      slices: [
        { productId: env.products.p1, campaignTo: CAMPAIGN_SWITCH },
        { productId: env.products.p2, campaignFrom: CAMPAIGN_SWITCH },
      ],
    });
    await env.rows(
      `INSERT INTO accounting_policies (tenant_id, row_version, policy_kind, unit_id, scope_key, version, body,
              effective_from, approved_at)
       VALUES ($1, 1, 'loss_accounting', $2::uuid, $2, 1, $3::jsonb, '2026-01-01T00:00:00Z', now())`,
      [
        env.world.tenantA,
        unit,
        JSON.stringify({ ...POLICY, targetSource: 'plan' }),
      ],
    );
    await insertCadenceRows(env, unit, [
      { fromDate: CADENCE_FROM, grain: 'day' },
    ]);
    await env.materialize([unit], A, NEXT_DAY);
    periodId = await env.periodId(unit, A);
    await env
      .post('production-events', {
        unitId: unit,
        startTime: A,
        endTime: NEXT_DAY,
        physicalType: 'production_loss',
        reasonCodeId: env.world.reasonR1,
        declaredFigures: {
          planned: 2000,
          actual: 1900,
          shortfall: 100,
          uom: 't',
          sourceStatus: 'CONFIRMED',
        },
      })
      .expect(201);
    await env.settle();
  });
  afterAll(() => env.stop());

  it('the day target is the sum of the day’s leaves of the slice product only (P06)', async () => {
    const leaves = await env.rows<{ product: string; total: string }>(
      `SELECT ps.product_id::text AS product, sum(pp.target)::text AS total
         FROM plan_periods pp JOIN plan_product_slices ps ON ps.id = pp.slice_id
        WHERE pp.unit_id = $1 AND pp.utc_start < $3 AND pp.utc_end > $2
        GROUP BY ps.product_id ORDER BY sum(pp.target) DESC`,
      [env.world.unitA1, A, NEXT_DAY],
    );
    expect(leaves.map((l) => [l.product, Number(l.total)])).toEqual([
      [env.products.p1, 1440],
      [env.products.p2, 720],
    ]);
    const body = await env.accounting(periodId);
    expect(body.data.run).toMatchObject({ status: 'validated' });
    // P1 only — before P06 the sum of every leaf of the version, 2160
    expect(Number(env.totals(body, 'plan').target)).toBe(1440);
  });
});
