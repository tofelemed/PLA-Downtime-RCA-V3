import { retireUnitFuture } from '../../src/periods/retired-units';
import { serviceActor } from '../../src/reconciliation/workflow-recorder';
import { GatewayWorld } from './support/gateway-world';
import { publishHdpeCalendar } from './support/hdpe-calendar';

interface VersionBody {
  id: string;
}

/** 15 Nov 2026 06:00 Tehran: Extruder1 is retired from here in the last case. */
const RETIRED_AT = '2026-11-15T02:30:00Z';

/** Extruder1's own calendar: one 24 h "Day" shift from the site's 06:00 day start (P1 1.5 lets it publish). */
const OVERRIDE = {
  timezone: 'Asia/Tehran',
  operationalDayStart: '06:00',
  shiftTemplates: [{ name: 'Day', startLocal: '06:00', endLocal: '06:00' }],
  effectiveFrom: '2026-11-01',
};

/**
 * P7 7.2a (T09, D-P7-2): a unit calendar override can end. HDPE-TRAIN site calendar Day/Night from 06:00 Asia/Tehran;
 * Extruder1 runs its own 24 h calendar from 1 Nov. "End this override" publishes a copy of that version ending on
 * 12 Nov (the newest unit version), regenerating from 12 Nov: Extruder1 gets the site's Day/Night shifts from
 * 12 Nov and keeps its earlier instances. Drafted by `admin`, published by `approver` (two people). Test data only.
 */
describe('a unit calendar override can end (7.2a, T09)', () => {
  const env = new GatewayWorld();

  const instanceNames = async (date: string) =>
    (
      await env.rows<{ shift_name: string }>(
        `SELECT shift_name FROM shift_instances WHERE unit_id = $1 AND local_date = $2::date ORDER BY utc_start`,
        [env.extruder1, date],
      )
    ).map((row) => row.shift_name);
  const draftAndPublish = async (
    body: Record<string, unknown>,
    regenerateFrom: string,
  ) => {
    const draft = await env
      .post('calendar-versions', { ...body, unitId: env.extruder1 })
      .expect(201);
    await env
      .post(
        `calendar-versions/${(draft.body as VersionBody).id}/publish`,
        { reason: 'Extruder1 own calendar', regenerateFrom },
        env.approver,
      )
      .expect(200);
  };

  beforeAll(async () => {
    await env.start();
    await publishHdpeCalendar(env);
    await draftAndPublish(OVERRIDE, '2026-11-01');
  }, 600_000);
  afterAll(() => env.stop());

  it('publishing "End this override" from 12 Nov gives Extruder1 Day/Night shifts from 12 Nov and keeps earlier instances', async () => {
    expect(await instanceNames('2026-11-11')).toEqual(['Day']);
    await draftAndPublish(
      { ...OVERRIDE, effectiveTo: '2026-11-12' },
      '2026-11-12',
    );
    expect(await instanceNames('2026-11-12')).toEqual(['Day', 'Night']);
    expect(await instanceNames('2026-11-20')).toEqual(['Day', 'Night']);
    expect(await instanceNames('2026-11-11')).toEqual(['Day']);
  });

  it('the units on their own calendar no longer list Extruder1 once the override has ended', async () => {
    const site = (
      await env.rows<{ id: string }>(
        `SELECT id FROM sites WHERE tenant_id = $1 AND is_default`,
        [env.world.tenantA],
      )
    )[0].id;
    const response = await env
      .get(`calendar-versions/own-calendar-units?siteId=${site}`)
      .expect(200);
    expect((response.body as { unitIds: string[] }).unitIds).not.toContain(
      env.extruder1,
    );
  });

  it('publishing a unit version for a retired unit writes no shift instances after its retirement (P7 review M2, F08)', async () => {
    await env.harness.dataSource.transaction(async (manager) => {
      await retireUnitFuture(manager, {
        tenantId: env.world.tenantA,
        unitId: env.extruder1,
        at: new Date(RETIRED_AT),
        actor: serviceActor('test'),
      });
      await manager.query(`UPDATE units SET retired_at = $2 WHERE id = $1`, [
        env.extruder1,
        RETIRED_AT,
      ]);
    });
    const after = () =>
      env.rows<{ id: string }>(
        `SELECT id FROM shift_instances WHERE unit_id = $1 AND utc_start >= $2`,
        [env.extruder1, RETIRED_AT],
      );
    expect(await after()).toEqual([]);
    await draftAndPublish(OVERRIDE, '2026-11-15');
    expect(await after()).toEqual([]);
  });
});
