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

interface Template {
  dayStart: string;
  night: string;
}

const FROM = new Date('2026-11-01T02:30:00Z');
const TO = new Date('2026-11-06T02:30:00Z');

/**
 * P4 4.5 (T07, A18, A19, A21, B01): a site calendar republish that regenerates instances from a date rebuilds
 * Extruder1's unapproved days on the new shift times, keeps the blocked ones and dates the events again. HDPE-TRAIN
 * (Asia/Tehran) under a plant-wide declared version with a shift cadence from 1 Nov; periods of 1–5 Nov materialised.
 * Each republish publishes a version bounded to 6 Nov with `regenerateFrom` and relays the recalculation message the
 * publish sends. Test data only.
 */
describe('a calendar republish rebuilds periods (4.5)', () => {
  const env = new GatewayWorld();
  let stopId = '';

  const firstStarts = async (dates: string[]) =>
    (
      await env.rows<{ start: Date }>(
        `SELECT min(utc_start) AS start FROM current_production_periods
          WHERE unit_id = $1 AND local_date = ANY($2::date[]) GROUP BY local_date ORDER BY local_date`,
        [env.extruder1, dates],
      )
    ).map((row) => new Date(row.start).toISOString());

  /**
   * Publishes a site calendar version effective `[effectiveFrom, 6 Nov)` with Day from `dayStart` and Night from
   * `night`, regenerating instances from `regenerateFrom`; relays the publish's recalculation message and returns
   * Extruder1's rebuild.
   */
  const republish = async (
    dates: { effectiveFrom: string; regenerateFrom: string },
    template: Template,
  ): Promise<RebuildResult> => {
    const created = await env
      .post('calendar-versions', {
        timezone: 'Asia/Tehran',
        operationalDayStart: template.dayStart,
        shiftTemplates: [
          {
            name: 'Day',
            startLocal: template.dayStart,
            endLocal: template.night,
          },
          {
            name: 'Night',
            startLocal: template.night,
            endLocal: template.dayStart,
          },
        ],
        effectiveFrom: dates.effectiveFrom,
        effectiveTo: '2026-11-06',
      })
      .expect(201);
    await env
      .post(
        `calendar-versions/${(created.body as { id: string }).id}/publish`,
        { reason: 'new shift times', regenerateFrom: dates.regenerateFrom },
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
    // only 1–5 Nov keep instances, so a moved day start meets no instance of another version
    await env.rows(
      `DELETE FROM shift_instances WHERE tenant_id = $1 AND (local_date < '2026-11-01' OR local_date > '2026-11-05')`,
      [env.world.tenantA],
    );
    await env.materialize(
      [env.extruder1],
      FROM.toISOString(),
      TO.toISOString(),
    );
    const stop = await env
      .post('production-events', {
        unitId: env.extruder1,
        startTime: '2026-11-04T03:00:00Z',
        endTime: '2026-11-04T03:20:00Z',
        physicalType: 'downtime',
        reasonCodeId: env.world.reasonR1,
      })
      .expect(201);
    stopId = (stop.body as { id: string }).id;
  }, 600_000);
  afterAll(() => env.stop());

  const stopDate = async () =>
    (
      await env.rows<{ d: string }>(
        `SELECT to_char(production_date, 'YYYY-MM-DD') AS d FROM production_events WHERE id = $1`,
        [stopId],
      )
    )[0].d;

  it('new shift times rebuild the unapproved days, keep the approved one and date the stop again (T07, B01)', async () => {
    expect(await stopDate()).toBe('2026-11-04');
    await approvePeriodOn(env, env.extruder1, '2026-11-02');
    const result = await republish(
      { effectiveFrom: '2026-11-02', regenerateFrom: '2026-11-02' },
      { dayStart: '07:00', night: '19:00' },
    );
    expect(result).toMatchObject({
      keptDates: ['2026-11-02'],
      rebuiltDates: ['2026-11-03', '2026-11-04', '2026-11-05'],
      retiredPeriods: 6,
      createdPeriods: 6,
      boundaryChanges: [
        { localDate: '2026-11-03', kind: 'gap', seconds: 3600 },
      ],
    });
    expect(
      await firstStarts([
        '2026-11-02',
        '2026-11-03',
        '2026-11-04',
        '2026-11-05',
      ]),
    ).toEqual([
      '2026-11-02T02:30:00.000Z',
      '2026-11-03T03:30:00.000Z',
      '2026-11-04T03:30:00.000Z',
      '2026-11-05T03:30:00.000Z',
    ]);
    expect(await stopDate()).toBe('2026-11-03');
  });

  it('a day start moved earlier clips the rebuilt neighbour of the kept day instead of aborting (A19)', async () => {
    const result = await republish(
      { effectiveFrom: '2026-11-01', regenerateFrom: '2026-11-01' },
      { dayStart: '05:00', night: '17:00' },
    );
    expect(result).toMatchObject({
      keptDates: ['2026-11-02'],
      boundaryChanges: [
        { localDate: '2026-11-01', kind: 'gap', seconds: 3600 },
        { localDate: '2026-11-03', kind: 'clipped', seconds: 3600 },
      ],
    });
    expect(
      await firstStarts([
        '2026-11-02',
        '2026-11-03',
        '2026-11-04',
        '2026-11-05',
      ]),
    ).toEqual([
      '2026-11-02T02:30:00.000Z',
      '2026-11-03T02:30:00.000Z',
      '2026-11-04T01:30:00.000Z',
      '2026-11-05T01:30:00.000Z',
    ]);
  });

  it('an open data hold keeps its date on a republish (A21)', async () => {
    const [period] = await env.rows<{ id: string }>(
      `SELECT id FROM current_production_periods WHERE unit_id = $1 AND local_date = '2026-11-05'
        ORDER BY utc_start LIMIT 1`,
      [env.extruder1],
    );
    await env.rows(
      `INSERT INTO period_data_holds (tenant_id, row_version, period_id, unit_id, kind, reason, started_at)
       VALUES ($1, 1, $2, $3, 'lab', 'waiting for the lab', now())`,
      [env.world.tenantA, period.id, env.extruder1],
    );
    const result = await republish(
      { effectiveFrom: '2026-11-05', regenerateFrom: '2026-11-05' },
      { dayStart: '06:00', night: '18:00' },
    );
    expect(result).toMatchObject({
      keptDates: ['2026-11-05'],
      rebuiltDates: [],
    });
    expect(
      await env.rows(
        `SELECT h.id FROM period_data_holds h JOIN current_production_periods p ON p.id = h.period_id
          WHERE h.period_id = $1 AND h.ended_at IS NULL`,
        [period.id],
      ),
    ).toHaveLength(1);
  });
});
