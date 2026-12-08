import { A, HOUR, NEXT_DAY } from './support/actuals-world';
import { AccountingWorld, plus } from './support/accounting-world';
import { DAY1 } from './support/plan-world';

interface Aggregate {
  metric: string;
  numerator: string | null;
  value: string | null;
}

interface Origin {
  kind: string;
  unitId: string;
  unitCode: string;
  ongoing: boolean;
}

interface RateLossBody {
  data: {
    months: Array<{ month: string; equivalentDowntime: Aggregate }>;
    total: { equivalentDowntime: Aggregate };
  };
}

interface ReportBody {
  data: {
    groups: Array<{ key: string | null; value: string; origin: Origin | null }>;
    summary: Aggregate[];
    starvationAtOrigin: Array<{
      originUnitId: string;
      originUnitCode: string;
      seconds: string;
      microSeconds: string;
    }>;
  };
}

/**
 * D-P7-9 / OD9 (7.7d) on real Postgres: A3 feeds A2 directly (an approved flow route, no buffer). A3 stops for 1 h in
 * shift A of 1 Mar 2027; A2 records no stop of its own, so it stands for that hour starved by A3. The downtime report
 * of A2 lists the hour as the origin group of A3 (never "Not coded"); a scope of A2 and A3 counts the hour once, at
 * A3's stop, and lists A2's share apart in `starvationAtOrigin`. Final wave 9: A3 also runs at 0.4 for 1 h; A2's
 * derived 1 440 s of equivalent downtime are counted at A3 only in the scope of both. Test data only.
 */
describe('derived starvation in the downtime report (7.7d, D-P7-9, OD9)', () => {
  const env = new AccountingWorld();
  let codeA3 = '';

  const report = async (unitIds: string[]) =>
    (
      await env
        .get(
          `reports/downtime?from=${encodeURIComponent(DAY1)}&to=${encodeURIComponent(NEXT_DAY)}` +
            unitIds.map((u) => `&unitIds=${u}`).join(''),
        )
        .expect(200)
    ).body as ReportBody;
  const metric = (body: ReportBody, name: string) =>
    body.data.summary.find((s) => s.metric === name);
  const rateLoss = async (unitIds: string[]) =>
    (
      await env
        .get(
          `reports/rate-loss?from=${encodeURIComponent(DAY1)}&to=${encodeURIComponent(NEXT_DAY)}` +
            unitIds.map((u) => `&unitIds=${u}`).join(''),
        )
        .expect(200)
    ).body as RateLossBody;

  beforeAll(async () => {
    await env.start();
    const created = await env
      .post('flow-routes', {
        fromUnitId: env.world.unitA3,
        toUnitId: env.world.unitA2,
        effectiveFrom: '2026-01-01T00:00:00Z',
      })
      .set('Idempotency-Key', 'dds-route')
      .expect(201);
    await env
      .post(
        `flow-routes/${(created.body as { id: string }).id}/approve`,
        {},
        env.approver,
      )
      .set('Idempotency-Key', 'dds-approve')
      .expect(200);
    await env.materialize([env.world.unitA2, env.world.unitA3]);
    await env.lossEvent(env.world.unitA3, plus(A, 4 * HOUR), 1, {
      scheduleClass: 'unplanned',
    });
    await env.lossEvent(env.world.unitA3, plus(A, 6 * HOUR), 1, {
      physicalType: 'slowdown',
      oeeComponent: 'performance',
      impactMode: 'fractional',
      impactFraction: '0.4',
      description: 'test slowdown',
    });
    await env.settle();
    for (const unit of [env.world.unitA3, env.world.unitA2])
      await env.recompute(await env.periodId(unit, A));
    const [row] = await env.rows<{ code: string }>(
      `SELECT "code" FROM "units" WHERE "id" = $1`,
      [env.world.unitA3],
    );
    codeA3 = row.code;
  });
  afterAll(() => env.stop());

  it('A2 alone: the origin group names A3 with 3 600 s and no "Not coded" row; the hour is A2\'s downtime', async () => {
    const body = await report([env.world.unitA2]);
    expect(body.data.groups).toEqual([
      expect.objectContaining({
        key: null,
        value: '3600',
        origin: {
          kind: 'upstream_starvation',
          unitId: env.world.unitA3,
          unitCode: codeA3,
          ongoing: false,
        },
      }),
    ]);
    expect(metric(body, 'downtime_total')?.value).toBe('3600');
    expect(metric(body, 'downtime_external')?.value).toBe('3600');
    expect(metric(body, 'downtime_equivalent')?.value).toBe('1440');
    expect(body.data.starvationAtOrigin).toEqual([]);
  });

  it("OD9: A2 + A3 counts A3's hour once and lists A2's starved hour apart, counted at A3", async () => {
    const body = await report([env.world.unitA2, env.world.unitA3]);
    const rows = body.data.groups.map((g) => [
      g.key,
      g.value,
      g.origin?.unitId ?? null,
    ]);
    expect(rows).toHaveLength(2);
    expect(rows).toEqual(
      expect.arrayContaining([
        [null, '3600', null],
        [null, '3600', env.world.unitA3],
      ]),
    );
    expect(metric(body, 'downtime_total')?.value).toBe('3600');
    expect(metric(body, 'downtime_external')?.value).toBe('0');
    expect(metric(body, 'downtime_equivalent')?.value).toBe('1440');
    expect(body.data.starvationAtOrigin).toEqual([
      {
        originUnitId: env.world.unitA3,
        originUnitCode: codeA3,
        seconds: '3600',
        microSeconds: '0',
      },
    ]);
  });

  it("final wave 9: the rate loss of A2 alone holds its derived 1 440 s; A2 + A3 counts A3's slowdown once (1 440 s, not 2 880 s), per month and in total", async () => {
    const alone = await rateLoss([env.world.unitA2]);
    expect(alone.data.total.equivalentDowntime.value).toBe('1440');
    const both = await rateLoss([env.world.unitA2, env.world.unitA3]);
    expect(both.data.total.equivalentDowntime.value).toBe('1440');
    expect(both.data.months.map((m) => m.equivalentDowntime.value)).toEqual([
      '1440',
    ]);
  });
});
