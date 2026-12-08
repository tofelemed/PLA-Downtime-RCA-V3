import { CalendarMaterializerService } from '../../src/calendar/calendar-materializer.service';
import { SitesService } from '../../src/calendar/sites.service';
import {
  retireUnitFuture,
  UNIT_RETIRED,
} from '../../src/periods/retired-units';
import { serviceActor } from '../../src/reconciliation/workflow-recorder';
import { GATEWAY_DECLARED_FROM } from '../fixtures/cadence/hdpe-cadence';
import {
  approvedCadence,
  approvePeriodOn,
  declaredPlant,
} from './support/cadence-world';
import { GatewayWorld } from './support/gateway-world';
import { publishHdpeCalendar } from './support/hdpe-calendar';

/** 10 Nov 2026 06:00 Tehran: the start of the 10 Nov Day shift. */
const DAY_10NOV = '2026-11-10T02:30:00Z';
/** 10 Nov 2026 11:30 Tehran: inside the 10 Nov Day shift. */
const MID_DAY_10NOV = '2026-11-10T08:00:00Z';

/**
 * P7 7.1 (F08): a retired unit gets no shift instances or periods after its retirement. World: the HDPE-TRAIN
 * calendar (Day 06:00–18:00, Night 18:00–06:00 Asia/Tehran) under a plant-wide declared version; POLY1 (approved
 * HD5502 profile, no active asset) on shift cadence, its instances and periods of 9–14 Nov materialised before
 * each case. Test data only.
 */
describe('retired units get no instances or periods (7.1, F08)', () => {
  const env = new GatewayWorld();
  const unit = () => env.poly1;

  const starts = async (table: string, range: { from: string; to?: string }) =>
    (
      await env.rows<{ utc_start: Date }>(
        `SELECT utc_start FROM ${table}
          WHERE unit_id = $1 AND utc_start >= $2 AND ($3::timestamptz IS NULL OR utc_start < $3)
          ORDER BY utc_start`,
        [unit(), range.from, range.to ?? null],
      )
    ).map((row) => new Date(row.utc_start));
  const instanceStarts = (range: { from: string; to?: string }) =>
    starts('shift_instances', range);
  const currentPeriodStarts = (range: { from: string; to?: string }) =>
    starts('current_production_periods', range);
  const retiredReasons = async () =>
    (
      await env.rows<{ retired_reason: string }>(
        `SELECT DISTINCT retired_reason FROM production_periods WHERE unit_id = $1 AND retired_at IS NOT NULL`,
        [unit()],
      )
    ).map((row) => row.retired_reason);
  const retiredAt = async () =>
    (
      await env.rows<{ retired_at: Date | null }>(
        `SELECT retired_at FROM units WHERE id = $1`,
        [unit()],
      )
    )[0].retired_at;

  /** Shift instances of POLY1 for `[from, to)` from the units the site still has: missing dates, or replaced from `replaceFrom`. */
  const materializeInstances = async (
    from: string,
    to: string,
    replaceFrom: string | null = null,
  ) => {
    const sites = env.app.get(SitesService);
    const site = await sites.defaultSite(env.world.tenantA);
    await env.app.get(CalendarMaterializerService).materialize({
      site,
      unitIds: (await sites.unitIdsOf(site)).filter((id) => id === unit()),
      from,
      to,
      replaceFrom,
      actorId: null,
    });
  };
  const materializePeriods = (from: string, to: string) =>
    env.materialize([unit()], from, to);

  /**
   * Test data only: an approved revision is immutable in production (a revise opens a new one), so the reset between
   * cases suspends the immutability trigger for its delete. `approvePeriodOn` writes bare rows (nothing references them).
   */
  const deleteRevisions = async (where: string, params: unknown[]) => {
    const trigger = 'trg_accounting_revisions_approved_immutable';
    await env.rows(
      `ALTER TABLE accounting_revisions DISABLE TRIGGER ${trigger}`,
    );
    try {
      await env.rows(`DELETE FROM accounting_revisions WHERE ${where}`, params);
    } finally {
      await env.rows(
        `ALTER TABLE accounting_revisions ENABLE TRIGGER ${trigger}`,
      );
    }
  };

  /** As the retire route does, with the instant given (the app clock is fixed): one transaction. */
  const retireAt = (at: string) =>
    env.harness.dataSource.transaction(async (manager) => {
      const result = await retireUnitFuture(manager, {
        tenantId: env.world.tenantA,
        unitId: unit(),
        at: new Date(at),
        actor: serviceActor('test'),
      });
      await manager.query(`UPDATE units SET retired_at = $2 WHERE id = $1`, [
        unit(),
        at,
      ]);
      return result;
    });

  beforeAll(async () => {
    await env.start();
    await publishHdpeCalendar(env);
    await declaredPlant(env, GATEWAY_DECLARED_FROM);
    await approvedCadence(env, unit(), [
      { fromDate: '2026-11-01', grain: 'shift' },
    ]);
  }, 600_000);
  afterAll(() => env.stop());

  beforeEach(async () => {
    await deleteRevisions(
      `period_id IN (SELECT id FROM production_periods WHERE unit_id = $1)`,
      [unit()],
    );
    await env.rows(`UPDATE units SET retired_at = NULL WHERE id = $1`, [
      unit(),
    ]);
    // replaced, not only filled: the world's 3 × 8 h calendar materialised November before the HDPE version (a
    // publish regenerates only from the day after the app clock, 2030), and a retirement at 11:30 leaves 10 Nov with
    // its Day instance only, which a fill (per date) keeps. A period of the same bounds is kept.
    await materializeInstances('2026-11-09', '2026-11-15', '2026-11-09');
    await materializePeriods('2026-11-09T02:30:00Z', '2026-11-15T02:30:00Z');
  });

  it('retiring POLY1 at 10 Nov 06:00 Tehran deletes later instances, retires later periods, and materialization builds none (F08)', async () => {
    await retireAt(DAY_10NOV);
    expect(await instanceStarts({ from: DAY_10NOV })).toEqual([]);
    expect(await currentPeriodStarts({ from: DAY_10NOV })).toEqual([]);
    expect(await retiredReasons()).toContain(UNIT_RETIRED);
    await materializeInstances('2026-11-10', '2026-11-15');
    await materializePeriods(DAY_10NOV, '2026-11-15T02:30:00Z');
    expect(await instanceStarts({ from: DAY_10NOV })).toEqual([]);
    expect(await currentPeriodStarts({ from: DAY_10NOV })).toEqual([]);
    expect(
      await currentPeriodStarts({
        from: '2026-11-09T02:30:00Z',
        to: DAY_10NOV,
      }),
    ).toHaveLength(2);
  });

  it('review focus 4: retired at 11:30 Tehran, the 10 Nov Day period stays current; Night 10 Nov and later go', async () => {
    await retireAt(MID_DAY_10NOV);
    expect(await currentPeriodStarts({ from: DAY_10NOV })).toEqual([
      new Date(DAY_10NOV),
    ]);
  });

  it('a later period with an approved revision: 409 UNIT_HAS_ACCOUNTED_PERIODS naming 12 Nov; nothing changes', async () => {
    await approvePeriodOn(env, unit(), '2026-11-12');
    const instancesBefore = await instanceStarts({ from: DAY_10NOV });
    const refusal = await retireAt(DAY_10NOV).catch((error: unknown) => error);
    const body = (
      refusal as {
        getResponse(): { code: string; details: { dates: string[] } };
      }
    ).getResponse();
    expect(body.code).toBe('UNIT_HAS_ACCOUNTED_PERIODS');
    expect(body.details.dates).toEqual(['2026-11-12']);
    expect(await retiredAt()).toBeNull();
    expect(await instanceStarts({ from: DAY_10NOV })).toEqual(instancesBefore);
  });

  it('the period holding the instant is not checked: an approved 10 Nov Day period does not refuse a retirement at 11:30 Tehran (per period, not per date)', async () => {
    await approvePeriodOn(env, unit(), '2026-11-10');
    await deleteRevisions(
      `period_id IN (SELECT id FROM current_production_periods WHERE unit_id = $1 AND utc_start >= $2)`,
      [unit(), '2026-11-10T14:30:00Z'],
    );
    await expect(retireAt(MID_DAY_10NOV)).resolves.toEqual(
      expect.objectContaining({ periodsRetired: 9 }),
    );
    expect(await currentPeriodStarts({ from: DAY_10NOV })).toEqual([
      new Date(DAY_10NOV),
    ]);
  });

  it('restore: the next materialization builds the unit again from the next operational date', async () => {
    await retireAt(DAY_10NOV);
    await env.post(`units/${unit()}/restore`, {}).expect(200);
    await materializeInstances('2026-11-11', '2026-11-15');
    await materializePeriods('2026-11-11T02:30:00Z', '2026-11-15T02:30:00Z');
    expect(
      await currentPeriodStarts({
        from: '2026-11-11T02:30:00Z',
        to: '2026-11-15T02:30:00Z',
      }),
    ).toHaveLength(8);
  });

  it('the retire route answers 200 and stamps the clock instant', async () => {
    await env.post(`units/${unit()}/retire`, {}).expect(200);
    expect(await retiredAt()).not.toBeNull();
  });
});
