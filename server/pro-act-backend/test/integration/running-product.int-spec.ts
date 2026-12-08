import { Dec } from '../../src/domain/actuals/decimal';
import { A, HOUR } from './support/actuals-world';
import { AccountingWorld, plus } from './support/accounting-world';

interface SliceRow {
  product_id: string;
  source: string;
  window_from: Date;
  window_to: Date;
  plan_period_id: string | null;
}

/**
 * P5 5.3b (P03, B29) on real Postgres: unit A1 is planned P1 for the period; a grade_transition P1 → P2 starting one
 * hour into the period is evidence of the running product. A recompute re-resolves the slices: P1 until the change
 * (source `plan`), P2 after it (`evidence_transition`) on the displaced P1 plan period with the warning
 * `running_product_differs_from_plan`; the plan targets of the two slices add up to the single P1 slice's target
 * (each clipped to its window), and the capacity ledger prices each slice at its own product's rate. Test data only.
 */
describe('the running product from evidence splits slices (5.3b)', () => {
  const env = new AccountingWorld();
  let periodId = '';
  let wholeTarget = '';

  const activeSlices = () =>
    env.rows<SliceRow>(
      `SELECT "product_id", "source"::text AS "source", "window_from", "window_to", "plan_period_id"
         FROM "period_product_slices" WHERE "period_id" = $1 AND "superseded_at" IS NULL ORDER BY "window_from"`,
      [periodId],
    );

  beforeAll(async () => {
    await env.start();
    await env.approvedPlan(env.world.unitA1);
    await env.materialize([env.world.unitA1]);
    periodId = await env.periodId(env.world.unitA1, A);
    await env.outputEvent(env.world.unitA1, A, plus(A, 8 * HOUR), '300');
    await env.settle();
    const before = await env.accounting(periodId);
    wholeTarget = env.totals(before, 'plan').target ?? '';
  }, 600_000);
  afterAll(() => env.stop());

  it('a P1 → P2 change one hour in cuts the slices; P2 is evidence on the displaced plan period', async () => {
    await env.lossEvent(env.world.unitA1, plus(A, HOUR), 1, {
      physicalType: 'grade_transition',
      scheduleClass: 'planned',
      oeeComponent: 'performance',
      fromProductId: env.products.p1,
      toProductId: env.products.p2,
      description: 'test transition',
    });
    await env.recompute(periodId);
    await env.settle();
    const slices = await activeSlices();
    expect(slices.map((s) => [s.product_id, s.source])).toEqual([
      [env.products.p1, 'plan'],
      [env.products.p2, 'evidence_transition'],
    ]);
    expect(new Date(slices[1].window_from).toISOString()).toBe(
      new Date(plus(A, HOUR)).toISOString(),
    );
    expect(slices[1].plan_period_id).toBe(slices[0].plan_period_id);
    const [period] = await env.rows<{ warnings: Array<{ code: string }> }>(
      `SELECT "warnings" FROM "production_periods" WHERE "id" = $1`,
      [periodId],
    );
    expect(period.warnings.map((w) => w.code)).toContain(
      'running_product_differs_from_plan',
    );
  });

  it('the two slice targets add up to the single slice target (each leaf clipped to its window, B29)', async () => {
    const body = await env.accounting(periodId);
    const targets = body.data.totals
      .filter((t) => t.ledger === 'plan')
      .map((t) => new Dec(t.target ?? '0'));
    expect(targets).toHaveLength(2);
    expect(targets.reduce((a, b) => a.plus(b)).toString()).toBe(
      new Dec(wholeTarget).toString(),
    );
  });
});
