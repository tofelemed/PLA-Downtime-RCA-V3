import {
  assertDeclaredConfirmed,
  lossEventCodingCounts,
  unverifiedLossEventIds,
} from '../../src/reconciliation/declared-events';
import { accountingPeriodsOf } from '../../src/v2/production-events/event-accounting-period';
import {
  GATEWAY_DECLARED_FROM,
  OT_MIDNIGHT_3NOV,
} from '../fixtures/cadence/hdpe-cadence';
import { TOPIC } from '../fixtures/mqtt/gateway';
import { HOUR } from './support/actuals-world';
import { approvedCadence, declaredPlant } from './support/cadence-world';
import { GatewayWorld } from './support/gateway-world';
import { publishHdpeCalendar } from './support/hdpe-calendar';

interface PeriodRow {
  id: string;
  local_date: string;
  shift_name: string | null;
  grain: 'shift' | 'day';
  utc_start: Date;
  utc_end: Date;
}

const SHIFT_DAY = 'pla:MRN-HDPE-EXT1-PLA-20261103-SHIFT-DAY';
const DAILY = 'pla:MRN-HDPE-EXT1-PLA-20261104-DAILY';

/**
 * P4 4.6 (I10): declared production losses are matched to periods by unit, production date and shift. HDPE-TRAIN
 * (Day/Night from 06:00 Asia/Tehran), a plant-wide declared version from 31 Oct, Extruder1's cadence shift from
 * 1 Nov, a production day on 4 Nov, shift from 5 Nov; periods of 1–5 Nov materialised. The cases build on each other.
 * Test data only.
 */
describe('declared events matched by production date and shift (4.6)', () => {
  const env = new GatewayWorld();

  const periodOf = async (date: string, shiftName: string | null) => {
    const rows = await env.rows<PeriodRow>(
      `SELECT id, to_char(local_date, 'YYYY-MM-DD') AS local_date, shift_name, grain, utc_start, utc_end
         FROM current_production_periods
        WHERE unit_id = $1 AND local_date = $2::date AND shift_name IS NOT DISTINCT FROM $3`,
      [env.extruder1, date, shiftName],
    );
    return rows[0];
  };
  const refOf = (row: PeriodRow) => ({
    tenantId: env.world.tenantA,
    unitId: env.extruder1,
    localDate: row.local_date,
    shiftName: row.shift_name,
    grain: row.grain,
    utcStart: new Date(row.utc_start),
    utcEnd: new Date(row.utc_end),
  });
  const idOf = async (eventId: string) =>
    (
      await env.rows<{ id: string }>(
        `SELECT id FROM production_events WHERE event_id = $1 ORDER BY created_at, id LIMIT 1`,
        [eventId],
      )
    )[0].id;
  const confirmed = (row: PeriodRow) =>
    env.harness.dataSource.transaction((manager) =>
      assertDeclaredConfirmed(manager, refOf(row)),
    );

  beforeAll(async () => {
    await env.start();
    await publishHdpeCalendar(env);
    await declaredPlant(env, GATEWAY_DECLARED_FROM);
    await approvedCadence(env, env.extruder1, [
      { fromDate: '2026-11-01', grain: 'shift' },
      { fromDate: '2026-11-04', grain: 'day' },
      { fromDate: '2026-11-05', grain: 'shift' },
    ]);
    await env.materialize(
      [env.extruder1],
      '2026-11-01T02:30:00Z',
      '2026-11-06T02:30:00Z',
    );
  }, 600_000);
  afterAll(() => env.stop());

  it('approval checks the matched event: sample 1 DETECTED blocks the Day shift, sample 3 CONFIRMED frees it', async () => {
    const dayShift = await periodOf('2026-11-03', 'Day');
    await env.deliver(TOPIC.pla, env.fresh(1));
    await expect(confirmed(dayShift)).rejects.toMatchObject({
      response: { code: 'DECLARED_NOT_CONFIRMED' },
    });
    await env.deliver(TOPIC.pla, env.fresh(3));
    await expect(confirmed(dayShift)).resolves.toBeUndefined();
    await expect(
      confirmed(await periodOf('2026-11-03', 'Night')),
    ).rejects.toMatchObject({ response: { code: 'DECLARED_NOT_CONFIRMED' } });
  });

  it('the day coding gate counts the events of the date, not those overlapping its window', async () => {
    await env.lossEvent(
      env.extruder1,
      OT_MIDNIGHT_3NOV.start,
      (Date.parse(OT_MIDNIGHT_3NOV.end) - Date.parse(OT_MIDNIGHT_3NOV.start)) /
        HOUR,
      {
        physicalType: 'production_loss',
        declaredFigures: { planned: 672, actual: 618, shortfall: 54, uom: 't' },
      },
    );
    const counts = (localDate: string) =>
      env.harness.dataSource.transaction((manager) =>
        lossEventCodingCounts(manager, {
          tenantId: env.world.tenantA,
          unitId: env.extruder1,
          localDate,
          period: null,
        }),
      );
    expect((await counts('2026-11-03')).events).toBe(2);
    expect((await counts('2026-11-02')).events).toBe(0);
    const dayShift = await periodOf('2026-11-03', 'Day');
    const ofDayShift = await env.harness.dataSource.transaction((manager) =>
      lossEventCodingCounts(manager, {
        tenantId: env.world.tenantA,
        unitId: env.extruder1,
        localDate: '2026-11-03',
        period: refOf(dayShift),
      }),
    );
    expect(ofDayShift.events).toBe(1);
  });

  it('the bulk verification of a period takes its matched production loss events not verified yet (D13, declared)', async () => {
    const dayShift = await periodOf('2026-11-03', 'Day');
    const pending = () =>
      env.harness.dataSource.transaction((manager) =>
        unverifiedLossEventIds(manager, refOf(dayShift)),
      );
    const matched = await pending();
    expect(matched).toEqual([await idOf(SHIFT_DAY)]);
    await env.rows(
      `UPDATE production_events SET verified_at = now(), verified_by = gen_random_uuid() WHERE id = $1 RETURNING id`,
      [matched[0]],
    );
    expect(await pending()).toEqual([]);
    const otherDay = refOf(await periodOf('2026-11-02', 'Day'));
    expect(
      await env.harness.dataSource.transaction((manager) =>
        unverifiedLossEventIds(manager, otherDay),
      ),
    ).toEqual([]);
  });

  it('View accounting links a declared event to its matched period', async () => {
    await env.deliver(TOPIC.pla, env.fresh(2));
    const [daily, shiftDay] = [await idOf(DAILY), await idOf(SHIFT_DAY)];
    const links = await env.harness.dataSource.transaction((manager) =>
      accountingPeriodsOf(manager, env.world.tenantA, [daily, shiftDay]),
    );
    expect(links.get(daily)?.periodId).toBe(
      (await periodOf('2026-11-04', null)).id,
    );
    expect(links.get(shiftDay)?.periodId).toBe(
      (await periodOf('2026-11-03', 'Day')).id,
    );
  });
});
