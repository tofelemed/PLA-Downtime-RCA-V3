import { Dec } from '../../src/domain/actuals/decimal';
import { A, HOUR } from './support/actuals-world';
import { AccountingWorld, plus } from './support/accounting-world';

interface TreeTotal {
  unit: string | null;
  amount: string | null;
  lines: number;
}
interface TreeBody {
  data: { totals: TreeTotal[]; periods: number };
}

const quantityOf = (body: TreeBody) =>
  body.data.totals.reduce((sum, t) => sum.plus(t.amount ?? '0'), new Dec(0));
const linesOf = (body: TreeBody) =>
  body.data.totals.reduce((sum, t) => sum + t.lines, 0);

/**
 * P5 Task 5.8 on real Postgres (F11): unit A1 runs P1 for the first hour and P2 after it (a grade transition one hour
 * in cuts the slices, 5.3b), with a stop in each product's window. A product filter keeps only the lines of the selected
 * product (by the slice each line was booked on): P1 lines + P2 lines = every line, and neither filter equals
 * the unfiltered tree. Downtime reports say `productFilterBasis: 'period'` (durations count the whole period).
 * Relations, not tonnes, so the spec does not depend on the world's rates. Test data only.
 */
describe('a product filter keeps only that product’s lines (5.8, F11)', () => {
  const env = new AccountingWorld();
  const window = `from=${encodeURIComponent(A)}&to=${encodeURIComponent(plus(A, 8 * HOUR))}`;
  const tree = async (extra = ''): Promise<TreeBody> =>
    (
      await env
        .get(
          `reports/loss-tree?unitIds=${env.world.unitA1}&${window}&groupBy=kind&metric=qty&ledger=plan${extra}`,
        )
        .expect(200)
    ).body as TreeBody;

  beforeAll(async () => {
    await env.start();
    await env.approvedPlan(env.world.unitA1);
    await env.materialize([env.world.unitA1]);
    await env.outputEvent(env.world.unitA1, A, plus(A, 8 * HOUR), '300');
    await env.lossEvent(env.world.unitA1, plus(A, HOUR), 1, {
      physicalType: 'grade_transition',
      scheduleClass: 'planned',
      oeeComponent: 'performance',
      fromProductId: env.products.p1,
      toProductId: env.products.p2,
      description: 'test transition',
    });
    // one stop while P1 runs (first hour), one while P2 runs
    await env.lossEvent(env.world.unitA1, plus(A, 0.25 * HOUR), 0.5);
    await env.lossEvent(env.world.unitA1, plus(A, 4 * HOUR), 2);
    await env.recompute(await env.periodId(env.world.unitA1, A));
    await env.settle();
  }, 600_000);
  afterAll(() => env.stop());

  it('each product keeps its own lines; together they are every line', async () => {
    const all = await tree();
    const p1 = await tree(`&productIds=${env.products.p1}`);
    const p2 = await tree(`&productIds=${env.products.p2}`);
    expect(linesOf(p1)).toBeGreaterThan(0);
    expect(linesOf(p2)).toBeGreaterThan(0);
    expect(linesOf(p1) + linesOf(p2)).toBe(linesOf(all));
    expect(quantityOf(p1).plus(quantityOf(p2)).toString()).toBe(
      quantityOf(all).toString(),
    );
    expect(quantityOf(p1).toString()).not.toBe(quantityOf(all).toString());
    // the period ran both products, so it is shown under each filter
    expect(p1.data.periods).toBe(all.data.periods);
    expect(p2.data.periods).toBe(all.data.periods);
  });

  it('both products together equal no filter', async () => {
    const all = await tree();
    const both = await tree(
      `&productIds=${env.products.p1}&productIds=${env.products.p2}`,
    );
    expect(quantityOf(both).toString()).toBe(quantityOf(all).toString());
    expect(linesOf(both)).toBe(linesOf(all));
  });

  it('the loss value report keeps only the selected product’s totals: P1 + P2 = every product (I4)', async () => {
    type Value = {
      data: {
        productFilterBasis: string | null;
        periods: number;
        total: { unvalued: Array<{ uom: string | null; quantity: string }> };
      };
    };
    const value = async (extra = '') =>
      (
        (
          await env
            .get(
              `reports/loss-value?unitIds=${env.world.unitA1}&${window}${extra}`,
            )
            .expect(200)
        ).body as Value
      ).data;
    const tonnes = (body: Value['data']) =>
      body.total.unvalued
        .filter((u) => u.uom === 't')
        .reduce((sum, u) => sum.plus(u.quantity), new Dec(0));
    const all = await value();
    const p1 = await value(`&productIds=${env.products.p1}`);
    const p2 = await value(`&productIds=${env.products.p2}`);
    expect(tonnes(p1).gt(0)).toBe(true);
    expect(tonnes(p2).gt(0)).toBe(true);
    expect(tonnes(p1).plus(tonnes(p2)).toString()).toBe(tonnes(all).toString());
    // P5 review I2: the period counts are the window's, whatever the product filter, and the view says so
    expect(all.productFilterBasis).toBeNull();
    expect(p1.productFilterBasis).toBe('lines');
    expect(p1.periods).toBe(all.periods);
  });

  it('P5 review I2: the loss tree and bad actors say their period counts are the whole window under a product filter', async () => {
    type Basis = {
      data: { productFilterBasis: string | null; periods: number };
    };
    const filtered = (await tree(
      `&productIds=${env.products.p1}`,
    )) as unknown as Basis;
    expect(filtered.data.productFilterBasis).toBe('lines');
    expect(
      ((await tree()) as unknown as Basis).data.productFilterBasis,
    ).toBeNull();
    const bad = async (extra = '') =>
      (
        (
          await env
            .get(
              `reports/bad-actors?month=2027-03&unitIds=${env.world.unitA1}${extra}`,
            )
            .expect(200)
        ).body as Basis
      ).data;
    const unfiltered = await bad();
    const p2 = await bad(`&productIds=${env.products.p2}`);
    expect(unfiltered.productFilterBasis).toBeNull();
    expect(p2.productFilterBasis).toBe('lines');
    expect(p2.periods).toBe(unfiltered.periods);
  });

  it('downtime counts whole periods and says so; without a product filter the basis is null', async () => {
    type Downtime = { data: { productFilterBasis: string | null } };
    const downtime = async (extra = '') =>
      (
        (
          await env
            .get(
              `reports/downtime?unitIds=${env.world.unitA1}&${window}${extra}`,
            )
            .expect(200)
        ).body as Downtime
      ).data.productFilterBasis;
    expect(await downtime()).toBeNull();
    expect(await downtime(`&productIds=${env.products.p1}`)).toBe('period');
  });

  it('a product that never ran on the unit keeps no line', async () => {
    const none = await tree(`&productIds=${env.products.pB}`);
    expect(linesOf(none)).toBe(0);
  });

  it('lines of a slice superseded since keep filtering by their own product; downtime drops the period (T8.2)', async () => {
    const before = await tree(`&productIds=${env.products.p2}`);
    await env.rows(
      `UPDATE "period_product_slices" SET "superseded_at" = now()
        WHERE "period_id" = $1 AND "product_id" = $2 AND "superseded_at" IS NULL`,
      [await env.periodId(env.world.unitA1, A), env.products.p2],
    );
    const after = await tree(`&productIds=${env.products.p2}`);
    expect(linesOf(after)).toBe(linesOf(before));
    expect(quantityOf(after).toString()).toBe(quantityOf(before).toString());
    type Downtime = {
      data: { total: string; productFilterBasis: string | null };
    };
    const downtime = (
      (
        await env
          .get(
            `reports/downtime?unitIds=${env.world.unitA1}&${window}&productIds=${env.products.p2}`,
          )
          .expect(200)
      ).body as Downtime
    ).data;
    expect(Number(downtime.total)).toBe(0);
    expect(downtime.productFilterBasis).toBe('period');
  });
});
