import { AccountingRunService } from '../../src/accounting/accounting-run.service';
import { ActualsJobsService } from '../../src/periods/actuals-jobs.service';
import { PeriodRebuildService } from '../../src/periods/period-rebuild.service';
import { serviceActor } from '../../src/reconciliation/workflow-recorder';
import {
  DAY_4NOV,
  GATEWAY_DECLARED_FROM,
} from '../fixtures/cadence/hdpe-cadence';
import {
  approvedCadence,
  approvePeriodOn,
  declaredPlant,
  tenantUser,
} from './support/cadence-world';
import { GatewayWorld } from './support/gateway-world';
import { publishHdpeCalendar } from './support/hdpe-calendar';

interface PeriodRow {
  id: string;
  grain: string;
  utc_start: Date;
  utc_end: Date;
}
interface RequestBody {
  requestId: string;
  rebuild: Record<string, unknown> | null;
}

const FROM = new Date('2026-11-01T02:30:00Z');
const TO = new Date('2026-11-06T02:30:00Z');

/**
 * P4 4.5 (T08, A20, A21): approving a PLA cadence request rebuilds Extruder1's periods on the HDPE-TRAIN calendar
 * (Day/Night from 06:00 Asia/Tehran) under a plant-wide declared version, shift cadence from 1 Nov; periods of 1–5 Nov
 * materialised. Test data only.
 */
describe('cadence switch rebuilds periods (4.5)', () => {
  const env = new GatewayWorld();
  let approver = '';

  const current = (date: string) =>
    env.rows<PeriodRow>(
      `SELECT id, grain, utc_start, utc_end FROM current_production_periods
        WHERE unit_id = $1 AND local_date = $2::date ORDER BY utc_start`,
      [env.extruder1, date],
    );
  const retiredCount = async (date: string) =>
    (
      await env.rows<{ n: number }>(
        `SELECT count(*)::int AS n FROM production_periods
          WHERE unit_id = $1 AND local_date = $2::date AND retired_at IS NOT NULL`,
        [env.extruder1, date],
      )
    )[0].n;
  const request = async (body: Record<string, unknown>) =>
    (
      await env
        .post('unit-period-grains', {
          unitId: env.extruder1,
          reason: 'weigher fault',
          ...body,
        })
        .expect(201)
    ).body as RequestBody;
  const approve = async (requestId: string) =>
    (
      await env
        .post(`unit-period-grains/requests/${requestId}/approve`, {}, approver)
        .expect(200)
    ).body as RequestBody;
  const reject = (requestId: string) =>
    env
      .post(
        `unit-period-grains/requests/${requestId}/reject`,
        { reason: 'not needed' },
        approver,
      )
      .expect(200);

  beforeAll(async () => {
    await env.start();
    await publishHdpeCalendar(env);
    await declaredPlant(env, GATEWAY_DECLARED_FROM);
    approver = await tenantUser(env, 'manager_approver');
    await approvedCadence(env, env.extruder1, [
      { fromDate: '2026-11-01', grain: 'shift' },
    ]);
    await env.materialize(
      [env.extruder1],
      FROM.toISOString(),
      TO.toISOString(),
    );
  }, 600_000);
  afterAll(() => env.stop());

  it('shift → day → shift on unapproved 4 Nov: two shift periods retired, one day period, then two shift periods again (T08)', async () => {
    const toDay = await request({
      fromDate: '2026-11-04',
      grain: 'day',
      untilDate: '2026-11-05',
    });
    const done = await approve(toDay.requestId);
    expect(done.rebuild).toEqual({
      fromDate: '2026-11-04',
      toDate: '2026-11-05',
      retiredPeriods: 2,
      createdPeriods: 1,
      keptDates: [],
    });
    expect(
      (await current('2026-11-04')).map((p) => [
        p.grain,
        p.utc_start,
        p.utc_end,
      ]),
    ).toEqual([['day', new Date(DAY_4NOV.start), new Date(DAY_4NOV.end)]]);
    const back = await request({
      fromDate: '2026-11-04',
      grain: 'shift',
      untilDate: '2026-11-05',
    });
    await approve(back.requestId);
    expect((await current('2026-11-04')).map((p) => p.grain)).toEqual([
      'shift',
      'shift',
    ]);
    expect(await retiredCount('2026-11-04')).toBe(3);
  });

  it('a switch over a day approved after the request is 422 CADENCE_DAY_APPROVED at approval and changes nothing; the rebuild refuses it under its locks too (A20)', async () => {
    const pending = await request({
      fromDate: '2026-11-03',
      grain: 'day',
      untilDate: '2026-11-04',
    });
    await approvePeriodOn(env, env.extruder1, '2026-11-03');
    const res = await env
      .post(
        `unit-period-grains/requests/${pending.requestId}/approve`,
        {},
        approver,
      )
      .expect(422);
    expect(res.body).toMatchObject({
      code: 'CADENCE_DAY_APPROVED',
      details: { dates: ['2026-11-03'] },
    });
    expect((await current('2026-11-03')).map((p) => p.grain)).toEqual([
      'shift',
      'shift',
    ]);
    await reject(pending.requestId);
    await expect(
      env.harness.dataSource.transaction((manager) =>
        env.app.get(PeriodRebuildService).rebuildDays(manager, {
          tenantId: env.world.tenantA,
          unitId: env.extruder1,
          fromDate: '2026-11-03',
          toDate: '2026-11-04',
          reason: 'test',
          onApproved: 'refuse',
          actor: serviceActor('test'),
        }),
      ),
    ).rejects.toMatchObject({
      response: { code: 'CADENCE_DAY_APPROVED' },
    });
  });

  it('retiring cancels the open revision and drops the queued job; a run for the retired period writes nothing', async () => {
    const [dayShift] = await current('2026-11-04');
    await env.recompute(dayShift.id);
    const [draft] = await env.rows<{ id: string; lifecycle: string }>(
      `SELECT id, lifecycle FROM accounting_revisions WHERE period_id = $1`,
      [dayShift.id],
    );
    expect(draft.lifecycle).toBe('draft');
    await env.harness.dataSource.transaction((manager) =>
      env.app
        .get(ActualsJobsService)
        .enqueueIds(manager, env.world.tenantA, [dayShift.id], 'test'),
    );
    const toDay = await request({
      fromDate: '2026-11-04',
      grain: 'day',
      untilDate: '2026-11-05',
    });
    await approve(toDay.requestId);
    expect(
      await env.rows(
        `SELECT r.lifecycle, a.action FROM accounting_revisions r
           JOIN approval_actions a ON a.revision_id = r.id AND a.action = 'cancel'
          WHERE r.id = $1`,
        [draft.id],
      ),
    ).toEqual([{ lifecycle: 'cancelled', action: 'cancel' }]);
    expect(
      await env.rows(
        `SELECT id FROM actuals_jobs WHERE period_id = $1 AND state = 'queued'`,
        [dayShift.id],
      ),
    ).toEqual([]);
    const outcome = await env.app
      .get(AccountingRunService)
      .run(dayShift.id, { reason: 'test', requestedBy: null });
    expect(outcome).toMatchObject({
      calculation: 'period_retired',
      calculationRunId: null,
    });
    expect(
      await env.rows(
        `SELECT id FROM accounting_revisions WHERE period_id = $1`,
        [dayShift.id],
      ),
    ).toHaveLength(1);
  });

  it('a proposed actuals adjustment blocks a date like an approved revision (A21)', async () => {
    const [dayShift] = await current('2026-11-05');
    // no plan covers November 2026 here: the slice the adjustment corrects is written by SQL
    await env.rows(
      `INSERT INTO period_product_slices (tenant_id, row_version, period_id, product_id, source, window_from, window_to)
       SELECT p.tenant_id, 1, p.id, $2, 'profile_default', p.utc_start, p.utc_end
         FROM production_periods p WHERE p.id = $1`,
      [dayShift.id, env.products.p1],
    );
    const inserted = await env.rows(
      `INSERT INTO actuals_adjustments (tenant_id, row_version, slice_id, period_id, unit_id, kind, quantity, basis,
              reason, evidence_ref, author_id)
       SELECT s.tenant_id, 1, s.id, s.period_id, $2, 'good', 1, 'measured', 'test', 'test',
              (SELECT u.id FROM users u WHERE u.tenant_id = s.tenant_id LIMIT 1)
         FROM period_product_slices s WHERE s.period_id = $1 AND s.superseded_at IS NULL LIMIT 1
       RETURNING id`,
      [dayShift.id, env.extruder1],
    );
    expect(inserted).toHaveLength(1);
    const res = await env
      .post('unit-period-grains', {
        unitId: env.extruder1,
        reason: 'weigher fault',
        fromDate: '2026-11-05',
        grain: 'day',
        untilDate: '2026-11-06',
      })
      .expect(422);
    expect(res.body).toMatchObject({
      code: 'CADENCE_DAY_APPROVED',
      details: {
        dates: ['2026-11-05'],
        blockers: [{ date: '2026-11-05', kind: 'actuals_adjustment' }],
      },
    });
    expect((await current('2026-11-05')).map((p) => p.id)).toContain(
      dayShift.id,
    );
  });
});
