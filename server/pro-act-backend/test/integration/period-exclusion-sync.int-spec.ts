import {
  PeriodRebuildService,
  RebuildResult,
} from '../../src/periods/period-rebuild.service';
import { GATEWAY_DECLARED_FROM } from '../fixtures/cadence/hdpe-cadence';
import {
  approvedCadence,
  approvePeriodOn,
  declaredPlant,
} from './support/cadence-world';
import { GatewayWorld } from './support/gateway-world';
import { publishHdpeCalendar } from './support/hdpe-calendar';

const FROM = new Date('2026-11-01T02:30:00Z');
const TO = new Date('2026-11-06T02:30:00Z');

/**
 * P5 5.9 (T04, P4 B28): a period's exclusion follows the calendar. HDPE-TRAIN (Asia/Tehran, Day 06:00–18:00, Night
 * 18:00–06:00) with Extruder1 on a shift cadence from 1 Nov; periods of 1–5 Nov materialised. A republish that
 * removes a wrong holiday un-excludes an unblocked date's periods (the rebuild key holds the exclusion) and queues
 * their recompute; on an approved (kept) date the periods keep their ids, get their flags synced and an open
 * restatement proposal (decision 3). Each republish is bounded to 6 Nov and relays the publish's recalculation
 * message. The cases build on each other in order. Test data only.
 */
describe('period exclusion follows the calendar (5.9)', () => {
  const env = new GatewayWorld();

  const periodsOn = (date: string) =>
    env.rows<{ id: string; is_excluded: boolean }>(
      `SELECT id, is_excluded FROM current_production_periods
        WHERE unit_id = $1 AND local_date = $2::date ORDER BY utc_start`,
      [env.extruder1, date],
    );
  const excluded = async (date: string) =>
    (await periodsOn(date)).map((p) => p.is_excluded);
  const queuedRecomputes = async (date: string) =>
    (
      await env.rows<{ n: string }>(
        `SELECT count(*)::text AS n FROM actuals_jobs j
           JOIN current_production_periods p ON p.id = j.period_id
          WHERE p.unit_id = $1 AND p.local_date = $2::date AND j.kind = 'recompute' AND j.state = 'queued'`,
        [env.extruder1, date],
      )
    )[0].n;

  /** Publishes the HDPE templates `[2026-11-01, 6 Nov)` with `holidays`, regenerating from `regenerateFrom`. */
  const republish = async (
    holidays: string[],
    regenerateFrom: string,
  ): Promise<RebuildResult> => {
    const created = await env
      .post('calendar-versions', {
        timezone: 'Asia/Tehran',
        operationalDayStart: '06:00',
        shiftTemplates: [
          { name: 'Day', startLocal: '06:00', endLocal: '18:00' },
          { name: 'Night', startLocal: '18:00', endLocal: '06:00' },
        ],
        holidays: holidays.map((date) => ({
          date,
          name: 'Holiday',
          treatment: 'excluded',
        })),
        effectiveFrom: '2026-11-01',
        effectiveTo: '2026-11-06',
      })
      .expect(201);
    await env
      .post(
        `calendar-versions/${(created.body as { id: string }).id}/publish`,
        { reason: 'holiday list corrected', regenerateFrom },
        env.approver,
      )
      .expect(200);
    const spy = jest.spyOn(env.app.get(PeriodRebuildService), 'rebuildDays');
    await env.relay();
    const call = spy.mock.calls.findIndex(
      ([, input]) => input.unitId === env.extruder1,
    );
    expect(call).toBeGreaterThanOrEqual(0);
    const result = (await spy.mock.results[call].value) as RebuildResult;
    spy.mockRestore();
    return result;
  };

  beforeAll(async () => {
    await env.start();
    await publishHdpeCalendar(env);
    await declaredPlant(env, GATEWAY_DECLARED_FROM);
    await approvedCadence(env, env.extruder1, [
      { fromDate: '2026-11-01', grain: 'shift' },
    ]);
    await env.rows(
      `DELETE FROM shift_instances WHERE tenant_id = $1 AND (local_date < '2026-11-01' OR local_date > '2026-11-05')`,
      [env.world.tenantA],
    );
    await env.materialize(
      [env.extruder1],
      FROM.toISOString(),
      TO.toISOString(),
    );
  }, 600_000);
  afterAll(() => env.stop());

  it('removing a wrong holiday on 3 Nov un-excludes both periods and recalculates them', async () => {
    await republish(['2026-11-03'], '2026-11-01');
    expect(await excluded('2026-11-03')).toEqual([true, true]);
    const result = await republish([], '2026-11-03');
    expect(result.rebuiltDates).toContain('2026-11-03');
    expect(await excluded('2026-11-03')).toEqual([false, false]);
    expect(await queuedRecomputes('2026-11-03')).toBe('2');
  });

  it('an approved 2 Nov keeps its periods, gets its flags synced and an open restatement proposal', async () => {
    await republish(['2026-11-02'], '2026-11-01');
    expect(await excluded('2026-11-02')).toEqual([true, true]);
    await approvePeriodOn(env, env.extruder1, '2026-11-02');
    const before = (await periodsOn('2026-11-02')).map((p) => p.id);
    const result = await republish([], '2026-11-01');
    expect(result.keptDates).toEqual(['2026-11-02']);
    const after = await periodsOn('2026-11-02');
    expect(after.map((p) => p.id)).toEqual(before);
    expect(after.map((p) => p.is_excluded)).toEqual([false, false]);
    await env.settle();
    const proposals = await env.rows<{ period_id: string }>(
      `SELECT period_id FROM period_change_proposals WHERE period_id = ANY($1::uuid[]) AND state = 'open'`,
      [before],
    );
    expect(proposals.map((p) => p.period_id).sort()).toEqual(
      [...before].sort(),
    );
  });
});
