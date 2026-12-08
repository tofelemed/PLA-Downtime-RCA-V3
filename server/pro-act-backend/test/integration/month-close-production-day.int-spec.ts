import { loadPlantClock } from '../../src/calendar/plant-clock.service';
import { loadMonthContext } from '../../src/close/month-context';
import { monthCoverage } from '../../src/close/month-coverage';
import { WorkflowPoliciesService } from '../../src/close/workflow-policies.service';
import { seedHdpePlant } from './support/hdpe-plant';
import { approvedPlantRules } from './support/plant-rules';
import { ReconciliationWorld } from './support/reconciliation-world';

/**
 * Month close on the plant clock (Task 1.7, T14), split out of `month-close.int-spec.ts` (1.9): on an
 * HDPE-shaped plant (Asia/Tehran, 06:00 day start, Thu + Fri weekend) the production day names the `current`
 * month and the month ends at the day start after its last production day; a stored month close keeps the
 * weekend it was created under (1.9 review fix).
 */
describe('the production day names the current month and ends the month (Task 1.7, T14)', () => {
  const env = new ReconciliationWorld();
  let hdpe = { tenantId: '', extruder1Id: '' };
  const manager = () => env.harness.dataSource.manager;
  const current = (now: Date) =>
    loadMonthContext(manager(), env.app.get(WorkflowPoliciesService), {
      tenantId: hdpe.tenantId,
      selector: 'current',
      now,
    });
  // Aban 1405 = 23 Oct – 21 Nov 2026 (last production day 21 Nov)
  const aban1405 = () => ({
    tenantId: hdpe.tenantId,
    firstDate: '2026-10-23',
    endDate: '2026-11-22',
  });

  beforeAll(async () => {
    await env.start();
    hdpe = await seedHdpePlant(manager(), env.world.organizationId);
    // reads no longer seed a plant rule (6.3a): the HDPE plant starts with the approved templates in force
    await approvedPlantRules(manager(), {
      tenantId: hdpe.tenantId,
      approvedBy: null,
    });
  });
  afterAll(() => env.stop());

  it('03:00 local on 1 Dec belongs to 30 Nov and to November (Gregorian plant)', async () => {
    await env.rows(
      `UPDATE tenants SET calendar_system = 'gregorian' WHERE id = $1`,
      [hdpe.tenantId],
    );
    try {
      const context = await current(new Date('2026-11-30T23:30:00Z'));
      expect(context.month.key).toBe('2026-11');
    } finally {
      await env.rows(
        `UPDATE tenants SET calendar_system = 'persian' WHERE id = $1`,
        [hdpe.tenantId],
      );
    }
  });

  it('03:00 local on 1 Dey 1405 is still Azar on a Persian plant', async () => {
    expect((await current(new Date('2026-12-21T23:30:00Z'))).month.key).toBe(
      '1405-09',
    );
  });

  it('a month is over at the day start after its last production day', async () => {
    const clock = await loadPlantClock(manager(), hdpe.tenantId);
    expect((await monthCoverage(manager(), aban1405(), clock)).endsAt).toEqual(
      new Date('2026-11-22T02:30:00Z'),
    );
  });

  it('a period that ends after that day start keeps the month open until it ends (A24)', async () => {
    // an Extruder1 production period of 1405-08-30 (21 Nov) closing late, at 09:30 local on 22 Nov
    await env.rows(
      `INSERT INTO production_periods (tenant_id, row_version, unit_id, utc_start, utc_end, local_date)
       VALUES ($1, 1, $2, '2026-11-21T14:30:00Z', '2026-11-22T06:00:00Z', '2026-11-21')`,
      [hdpe.tenantId, hdpe.extruder1Id],
    );
    const clock = await loadPlantClock(manager(), hdpe.tenantId);
    expect((await monthCoverage(manager(), aban1405(), clock)).endsAt).toEqual(
      new Date('2026-11-22T06:00:00Z'),
    );
  });

  it('a stored month close keeps the weekend it was created under; a later plant weekend edit does not move it (1.9)', async () => {
    const now = new Date('2026-12-07T08:00:00Z');
    const policies = env.app.get(WorkflowPoliciesService);
    const policy = await policies.monthClose(manager(), hdpe.tenantId, now);
    await env.rows(
      `INSERT INTO month_closes (tenant_id, row_version, calendar, month_key, first_date, end_date, state,
         policy_id, policy_version, weekend_days)
       VALUES ($1, 1, 'persian', '1405-08', '2026-10-23', '2026-11-22', 'open', $2, $3, '{6,7}')`,
      [hdpe.tenantId, policy.id, policy.version],
    );
    const context = await loadMonthContext(manager(), policies, {
      tenantId: hdpe.tenantId,
      selector: { key: '1405-08' },
      now,
    });
    expect(context.calendar.working.weekendDays).toEqual([6, 7]);
    expect(context.clock.settings.weekendDays).toEqual([4, 5]);
  });
});
