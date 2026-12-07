import { GATEWAY_DECLARED_FROM } from '../fixtures/cadence/hdpe-cadence';
import { TOPIC } from '../fixtures/mqtt/gateway';
import { approvedCadence, declaredPlant } from './support/cadence-world';
import { GatewayWorld } from './support/gateway-world';
import { publishHdpeCalendar } from './support/hdpe-calendar';

interface DayAccounted {
  unitId: string;
  localDate: string;
  periodId: string;
  planId: string | null;
}
interface ReportBody {
  data: {
    groups?: Array<{ key: string | null; periods?: number }>;
    buckets?: Array<{ key: string }>;
    dayAccounted: DayAccounted[];
  };
}

const FROM = '2026-11-03T02:30:00Z';
const TO = '2026-11-05T02:30:00Z';

/**
 * P4 4.10a (F4, T02, R5): shift and crew views leave out a day accounted as one daily total and list it instead.
 * HDPE-TRAIN (Day/Night from 06:00 Asia/Tehran) under a plant-wide declared version; Extruder1 on a shift cadence from
 * 1 Nov, a production day on 4 Nov, shift again from 5 Nov. Samples 4 and 5 (the 3 Nov stop) and a 4 Nov stop are
 * delivered, 3–4 Nov calculated. Test data only.
 */
describe('days accounted per day in shift and crew views (4.10a)', () => {
  const env = new GatewayWorld();
  let dayPeriod = '';

  const report = async (path: string, groupBy: string) =>
    (
      await env
        .get(
          `${path}?groupBy=${groupBy}&from=${encodeURIComponent(FROM)}&to=${encodeURIComponent(TO)}&unitIds=${env.extruder1}`,
        )
        .expect(200)
    ).body as ReportBody;

  /** No plan covers November 2026 here: each period gets its product slice by SQL, then a recompute. */
  const calculate = async () => {
    const periods = await env.rows<{ id: string }>(
      `SELECT id FROM current_production_periods WHERE unit_id = $1 AND utc_start >= $2 AND utc_start < $3
        ORDER BY utc_start`,
      [env.extruder1, FROM, TO],
    );
    for (const { id } of periods) {
      await env.rows(
        `INSERT INTO period_product_slices (tenant_id, row_version, period_id, product_id, source, window_from, window_to)
         SELECT p.tenant_id, 1, p.id, $2, 'profile_default', p.utc_start, p.utc_end FROM production_periods p
          WHERE p.id = $1`,
        [id, env.products.p1],
      );
      await env.post(`production-periods/${id}/recompute`, {}).expect(202);
    }
    await env.settle();
  };

  beforeAll(async () => {
    await env.start();
    await publishHdpeCalendar(env);
    await declaredPlant(env, GATEWAY_DECLARED_FROM);
    await approvedCadence(env, env.extruder1, [
      { fromDate: '2026-11-01', grain: 'shift' },
      { fromDate: '2026-11-04', grain: 'day' },
      { fromDate: '2026-11-05', grain: 'shift' },
    ]);
    await env.materialize([env.extruder1], FROM, TO);
    await env.deliver(TOPIC.downtime, env.fresh(4));
    await env.deliver(TOPIC.downtime, env.fresh(5));
    await env.lossEvent(env.extruder1, '2026-11-04T06:00:00Z', 1, {
      reasonCodeId: env.world.reasonR1,
    });
    await calculate();
    [{ id: dayPeriod }] = await env.rows<{ id: string }>(
      `SELECT id FROM current_production_periods WHERE unit_id = $1 AND grain = 'day'`,
      [env.extruder1],
    );
  }, 600_000);
  afterAll(() => env.stop());

  const theDay = () => [
    {
      unitId: env.extruder1,
      localDate: '2026-11-04',
      periodId: dayPeriod,
      planId: null,
    },
  ];

  it('crew grouping leaves the day out and lists it; day grouping keeps it', async () => {
    const crew = await report('reports/downtime', 'crew');
    expect(crew.data.dayAccounted).toEqual(theDay());
    const periods = (crew.data.groups ?? []).reduce(
      (sum, group) => sum + (group.periods ?? 0),
      0,
    );
    // only 3 Nov's Day shift has a stop cell; the 4 Nov day period, which has one too, is left out
    expect(periods).toBe(1);
    const day = await report('reports/downtime', 'day');
    expect(day.data.dayAccounted).toEqual([]);
    expect((day.data.groups ?? []).map((g) => g.key).sort()).toEqual([
      '2026-11-03',
      '2026-11-04',
    ]);
  });

  it('OEE by shift and the reconciliation trend by shift return the same day list and no group of the day', async () => {
    const oee = await report('reports/oee', 'shift');
    expect(oee.data.dayAccounted).toEqual(theDay());
    expect(
      (oee.data.groups ?? []).filter((g) => g.key?.startsWith('2026-11-04')),
    ).toEqual([]);
    const trend = await report('reports/reconciliation-trend', 'shift');
    expect(trend.data.dayAccounted).toEqual(theDay());
    expect(
      (trend.data.buckets ?? []).filter((b) => b.key.startsWith('2026-11-04')),
    ).toEqual([]);
  });
});
