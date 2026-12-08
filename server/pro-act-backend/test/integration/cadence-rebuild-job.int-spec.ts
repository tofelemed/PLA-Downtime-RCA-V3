import { randomUUID } from 'crypto';
import * as config from '../../src/config/app-config';
import { CadenceRebuildJobsService } from '../../src/cadence/cadence-rebuild-jobs.service';
import { CadenceRequestsService } from '../../src/cadence/cadence-requests.service';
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

  it('writes the result in the rebuild transaction: a lease lost to another worker rolls the rebuild back (P7 review M1)', async () => {
    const requested = await env
      .post('unit-period-grains', {
        unitId: env.extruder1,
        reason: 'weigher fault',
        fromDate: '2026-11-01',
        grain: 'day',
        untilDate: '2026-11-03',
      })
      .expect(201);
    const requestId = (requested.body as { requestId: string }).requestId;
    const accepted = await env
      .post(`unit-period-grains/requests/${requestId}/approve`, {}, approver)
      .expect(202);
    const { jobId } = accepted.body as { jobId: string };
    const requests: CadenceRequestsService = env.app.get(
      CadenceRequestsService,
    );
    const takeover = jest
      .spyOn(requests, 'applyQueued')
      .mockImplementationOnce(async (job, record) => {
        await env.rows(
          `UPDATE cadence_rebuild_jobs SET lease_owner = 'other-worker' WHERE id = $1`,
          [jobId],
        );
        takeover.mockRestore();
        return requests.applyQueued(job, record);
      });
    try {
      await expect(
        env.app.get(CadenceRebuildJobsService).runPending('int-worker'),
      ).resolves.toBe(1);
    } finally {
      takeover.mockRestore();
    }
    const [job] = await env.rows<{ state: string; lease_owner: string }>(
      `SELECT state, lease_owner FROM cadence_rebuild_jobs WHERE id = $1`,
      [jobId],
    );
    expect(job).toEqual({ state: 'running', lease_owner: 'other-worker' });
    const grains = await env.rows<{ state: string }>(
      `SELECT state FROM unit_period_grains WHERE request_id = $1`,
      [requestId],
    );
    expect(grains.every((row) => row.state === 'proposed')).toBe(true);
    const day1 = await env.rows<{ grain: string }>(
      `SELECT grain FROM current_production_periods WHERE unit_id = $1 AND local_date = '2026-11-01'`,
      [env.extruder1],
    );
    expect(day1.map((p) => p.grain)).toEqual(['shift', 'shift']);
    await env.rows(`DELETE FROM cadence_rebuild_jobs WHERE id = $1`, [jobId]);
    await env
      .post(
        `unit-period-grains/requests/${requestId}/reject`,
        { reason: 'test cleanup' },
        approver,
      )
      .expect(200);
  });

  it('a foreign tenant cannot read the job', async () => {
    const [job] = await env.rows<{ id: string }>(
      `SELECT id FROM cadence_rebuild_jobs LIMIT 1`,
    );
    await env
      .get(`unit-period-grains/rebuild-jobs/${job.id}`, env.adminB)
      .expect(404);
  });

  it('reclaims an abandoned job only after its back-off and fails one claimed more than 3 times (P7 review M1)', async () => {
    const abandoned = (expiredSecondsAgo: number, attempts: number) =>
      env.rows<{ id: string }>(
        `INSERT INTO cadence_rebuild_jobs (tenant_id, row_version, request_id, unit_id, state, lease_owner,
                lease_expiry, attempts)
         VALUES ($1, 1, $2, $3, 'running', 'dead-worker', now() - make_interval(secs => $4), $5) RETURNING id`,
        [
          env.world.tenantA,
          randomUUID(),
          env.extruder1,
          expiredSecondsAgo,
          attempts,
        ],
      );
    const [recent] = await abandoned(10, 1);
    const [exhausted] = await abandoned(86_400, 3);
    await expect(
      env.app.get(CadenceRebuildJobsService).runPending('int-worker'),
    ).resolves.toBe(1);
    const rows = await env.rows<{
      id: string;
      state: string;
      error_code: string | null;
    }>(
      `SELECT id, state, error_code FROM cadence_rebuild_jobs WHERE id = ANY($1::uuid[]) ORDER BY attempts`,
      [[recent.id, exhausted.id]],
    );
    expect(rows).toEqual([
      { id: recent.id, state: 'running', error_code: null },
      { id: exhausted.id, state: 'failed', error_code: 'ATTEMPTS_EXHAUSTED' },
    ]);
    await env.rows(
      `DELETE FROM cadence_rebuild_jobs WHERE id = ANY($1::uuid[])`,
      [[recent.id, exhausted.id]],
    );
  });
});
