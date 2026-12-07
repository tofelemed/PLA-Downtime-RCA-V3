import { PeriodMaterializerService } from '../../src/periods/period-materializer.service';
import { GATEWAY_DECLARED_FROM } from '../fixtures/cadence/hdpe-cadence';
import { declaredPlant, insertCadenceRows } from './support/cadence-world';
import { GatewayWorld } from './support/gateway-world';
import { publishHdpeCalendar } from './support/hdpe-calendar';

interface PeriodRow {
  local_date: string;
  grain: string;
  shift_name: string | null;
  shift_instance_id: string | null;
}

const FROM = new Date('2026-11-03T02:30:00Z');
const TO = new Date('2026-11-06T02:30:00Z');

/**
 * P4 4.4 (D-P4-4, T01, T02): the materializer builds one period per shift or per operational day from the unchanged
 * HDPE-TRAIN calendar (Day/Night from 06:00 Asia/Tehran), the grain from Extruder1's PLA cadence (shift from 1 Nov,
 * a production day on 4 Nov, shift from 5 Nov) under a plant-wide declared version. POLY1 has its own computed
 * version and a day row on 4 Nov, which must not cut a day period (decision 18, A17). Test data only.
 */
describe('period builder through the materializer (4.4)', () => {
  const env = new GatewayWorld();
  let instances4Nov: unknown[] = [];
  let calendarCount = 0;

  const periodsOf = (unitId: string) =>
    env.rows<PeriodRow>(
      `SELECT to_char(local_date, 'YYYY-MM-DD') AS local_date, grain, shift_name, shift_instance_id
         FROM current_production_periods
        WHERE unit_id = $1 AND utc_start >= $2 AND utc_start < $3 ORDER BY utc_start`,
      [unitId, FROM, TO],
    );
  const instancesOn = (unitId: string, date: string) =>
    env.rows(
      `SELECT id, shift_name, utc_start, utc_end, crew_id, is_excluded FROM shift_instances
        WHERE unit_id = $1 AND local_date = $2::date ORDER BY utc_start`,
      [unitId, date],
    );
  const calendars = async () =>
    (
      await env.rows<{ n: number }>(
        `SELECT count(*)::int AS n FROM calendar_versions WHERE tenant_id = $1`,
        [env.world.tenantA],
      )
    )[0].n;

  beforeAll(async () => {
    await env.start();
    await publishHdpeCalendar(env);
    await declaredPlant(env, GATEWAY_DECLARED_FROM);
    await insertCadenceRows(env, env.extruder1, [
      { fromDate: '2026-11-01', grain: 'shift' },
      { fromDate: '2026-11-04', grain: 'day' },
      { fromDate: '2026-11-05', grain: 'shift' },
    ]);
    await env.rows(
      `INSERT INTO accounting_policies (tenant_id, row_version, policy_kind, unit_id, scope_key, version, body,
              effective_from, approved_at)
       VALUES ($1, 1, 'loss_accounting', $2::uuid, $2::text, 1, $3::jsonb, $4, now())`,
      [
        env.world.tenantA,
        env.poly1,
        JSON.stringify({ lossBasis: 'computed', targetSource: 'plan' }),
        GATEWAY_DECLARED_FROM,
      ],
    );
    await insertCadenceRows(env, env.poly1, [
      { fromDate: '2026-11-04', grain: 'day' },
    ]);
    instances4Nov = await instancesOn(env.extruder1, '2026-11-04');
    calendarCount = await calendars();
    await env.harness.dataSource.transaction((manager) =>
      env.app.get(PeriodMaterializerService).materialize(manager, {
        tenantId: env.world.tenantA,
        unitIds: [env.extruder1, env.poly1],
        from: FROM,
        to: TO,
      }),
    );
  }, 600_000);
  afterAll(() => env.stop());

  it('materialising 3–5 Nov creates Day/Night on 3 and 5 Nov and one day period on 4 Nov; holidays and crews stay on the calendar (T01, T02)', async () => {
    const periods = await periodsOf(env.extruder1);
    expect(periods.map((p) => [p.local_date, p.grain, p.shift_name])).toEqual([
      ['2026-11-03', 'shift', 'Day'],
      ['2026-11-03', 'shift', 'Night'],
      ['2026-11-04', 'day', null],
      ['2026-11-05', 'shift', 'Day'],
      ['2026-11-05', 'shift', 'Night'],
    ]);
    expect(periods[2].shift_instance_id).toBeNull();
    expect(periods[0].shift_instance_id).toEqual(expect.any(String));
    expect(instances4Nov).toHaveLength(2);
    expect(await instancesOn(env.extruder1, '2026-11-04')).toEqual(
      instances4Nov,
    );
    expect(await calendars()).toBe(calendarCount);
  });

  it('a day row on a computed unit still builds shift periods (decision 18, A17)', async () => {
    const periods = await periodsOf(env.poly1);
    expect(
      periods
        .filter((p) => p.local_date === '2026-11-04')
        .map((p) => [p.grain, p.shift_name]),
    ).toEqual([
      ['shift', 'Day'],
      ['shift', 'Night'],
    ]);
  });

  it('materialising again creates nothing and skips nothing (idempotent)', async () => {
    const again = await env.harness.dataSource.transaction((manager) =>
      env.app.get(PeriodMaterializerService).materialize(manager, {
        tenantId: env.world.tenantA,
        unitIds: [env.extruder1, env.poly1],
        from: FROM,
        to: TO,
      }),
    );
    expect(again).toMatchObject({ created: 0, skipped: 0 });
  });
});
