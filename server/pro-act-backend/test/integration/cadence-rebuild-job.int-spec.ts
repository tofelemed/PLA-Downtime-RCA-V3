import * as config from '../../src/config/app-config';
import { CadenceRebuildJobsService } from '../../src/cadence/cadence-rebuild-jobs.service';
import { GATEWAY_DECLARED_FROM } from '../fixtures/cadence/hdpe-cadence';
import {
  approvedCadence,
  declaredPlant,
  tenantUser,
} from './support/cadence-world';
import { GatewayWorld } from './support/gateway-world';
import { publishHdpeCalendar } from './support/hdpe-calendar';

interface JobBody {
  id: string;
  requestId: string;
  state: string;
  result: Record<string, unknown> | null;
  errorCode: string | null;
}

const FROM = new Date('2026-11-01T02:30:00Z');
const TO = new Date('2026-11-06T02:30:00Z');

/**
 * P7 perf C (narrows D-P4-6): a cadence approval whose rebuild is above the configured size answers 202 with a job;
 * the request leaves the approval inbox and cannot be decided again until the worker has applied it; the job then
 * approves and rebuilds exactly like the synchronous path. HDPE-TRAIN calendar, Extruder1 periods of 1–5 Nov; the
 * day limit is set to 1 for the test. Test data only.
 */
describe('large cadence approvals run as a worker job (P7 perf C)', () => {
  const env = new GatewayWorld();
  let approver = '';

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
    const real = config.appConfig();
    jest.spyOn(config, 'appConfig').mockReturnValue({
      ...real,
      CADENCE_REBUILD_SYNC_MAX_DAYS: 1,
    });
  }, 600_000);
  afterAll(async () => {
    jest.restoreAllMocks();
    await env.stop();
  });

  it('answers 202, hides the request from the inbox, refuses a second decision, then the worker approves and rebuilds', async () => {
    const requested = await env
      .post('unit-period-grains', {
        unitId: env.extruder1,
        reason: 'weigher fault',
        fromDate: '2026-11-03',
        grain: 'day',
        untilDate: '2026-11-05',
      })
      .expect(201);
    const requestId = (requested.body as { requestId: string }).requestId;
    const accepted = await env
      .post(`unit-period-grains/requests/${requestId}/approve`, {}, approver)
      .expect(202);
    const { jobId, statusUrl } = accepted.body as {
      jobId: string;
      statusUrl: string;
    };
    expect(statusUrl).toBe(`/api/v2/unit-period-grains/rebuild-jobs/${jobId}`);

    const queued = await env
      .get(`unit-period-grains/rebuild-jobs/${jobId}`, approver)
      .expect(200);
    expect(queued.body as JobBody).toMatchObject({
      requestId,
      state: 'queued',
    });
    const inbox = await env
      .get('approval-inbox?kind=unit-cadence', approver)
      .expect(200);
    expect((inbox.body as { items: unknown[] }).items).toEqual([]);
    const again = await env
      .post(`unit-period-grains/requests/${requestId}/approve`, {}, approver)
      .expect(409);
    expect((again.body as { code: string }).code).toBe(
      'CADENCE_REBUILD_QUEUED',
    );
    const day3 = await env.rows<{ grain: string }>(
      `SELECT grain FROM current_production_periods WHERE unit_id = $1 AND local_date = '2026-11-03'`,
      [env.extruder1],
    );
    expect(day3.map((p) => p.grain)).toEqual(['shift', 'shift']);

    await expect(
      env.app.get(CadenceRebuildJobsService).runPending('int-worker'),
    ).resolves.toBe(1);
    const done = await env
      .get(`unit-period-grains/rebuild-jobs/${jobId}`, approver)
      .expect(200);
    expect(done.body as JobBody).toMatchObject({
      state: 'completed',
      errorCode: null,
      result: {
        fromDate: '2026-11-03',
        toDate: '2026-11-05',
        retiredPeriods: 4,
        createdPeriods: 2,
        keptDates: [],
      },
    });
    const rows = await env.rows<{ state: string; approved_by: string }>(
      `SELECT state, approved_by FROM unit_period_grains WHERE request_id = $1`,
      [requestId],
    );
    expect(rows.every((row) => row.state === 'approved')).toBe(true);
    const days = await env.rows<{ local_date: string; grain: string }>(
      `SELECT to_char(local_date, 'YYYY-MM-DD') AS local_date, grain FROM current_production_periods
        WHERE unit_id = $1 AND local_date IN ('2026-11-03', '2026-11-04') ORDER BY local_date`,
      [env.extruder1],
    );
    expect(days).toEqual([
      { local_date: '2026-11-03', grain: 'day' },
      { local_date: '2026-11-04', grain: 'day' },
    ]);
  });

  it('a foreign tenant cannot read the job', async () => {
    const [job] = await env.rows<{ id: string }>(
      `SELECT id FROM cadence_rebuild_jobs LIMIT 1`,
    );
    await env
      .get(`unit-period-grains/rebuild-jobs/${job.id}`, env.adminB)
      .expect(404);
  });
});
