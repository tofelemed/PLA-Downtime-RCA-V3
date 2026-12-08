import { randomUUID } from 'crypto';
import { PeriodSweepJob } from '../../src/periods/period-sweep.job';
import { SampleStore } from '../../src/signals/sample-store';
import { A, B, HOUR, NEXT_DAY } from './support/actuals-world';
import { plus } from './support/accounting-world';
import { ReconciliationWorld } from './support/reconciliation-world';

const DAY = 24 * HOUR;
/** The sweep runs 10 days after shift A ended: inside the 45-day default window, outside a 7-day one. */
const TEN_DAYS_LATE = plus(B, 10 * DAY);

/** Unit A1 reads its PI counter (no fallback); the policy body predates `lateDataWindowDays` (reads 45). */
const COUNTER_AUTHORITY = {
  measurement: 'output',
  productId: null,
  primarySource: 'pi_counter',
  fallback: null,
  conflictTolerance: 0,
  overrideRole: 'integration_admin',
};

/**
 * P5 Task 5.13b (I12) on real Postgres: the period sweep re-queues a settled period for late data inside its
 * unit's late data window — `lateDataWindowDays` of the approved output `source_authority` version in force,
 * else 45 days — approved days included, whose recompute opens a change proposal instead of a silent change.
 * Replaces `ACTUALS_RECHECK_DAYS` (7) and the `<> 'reconciled'` filter.
 */
describe('late data inside the source-authority window (5.13b, I12)', () => {
  const env = new ReconciliationWorld();
  let counter = '';
  let reason = '';
  let accountant = '';
  let checker = '';
  let revision = 1;

  /** A corrected reading of the shift-end counter value: a later source revision wins (late correction). */
  const lateCorrection = async (value: string) => {
    revision += 1;
    await env.app.get(SampleStore).insertSample({
      tenantId: env.world.tenantA,
      signalId: counter,
      observedAt: new Date(B),
      value,
      stateName: null,
      stateValue: null,
      quality: 'good',
      qualityFlags: null,
      rawId: randomUUID(),
      rawReceivedAt: new Date(),
      sourceRevision: String(revision),
    });
  };

  const sweepQueued = async (): Promise<string[]> => {
    await env.rows(`DELETE FROM "actuals_jobs" WHERE "state" = 'queued'`);
    await env.app.get(PeriodSweepJob).sweep(new Date(TEN_DAYS_LATE));
    const rows = await env.rows<{ period_id: string }>(
      `SELECT "period_id" FROM "actuals_jobs"
        WHERE "state" = 'queued' AND "request"->>'trigger' = 'period_settled'`,
    );
    return rows.map((row) => row.period_id);
  };

  const openProposals = async (periodId: string) =>
    (
      (
        await env
          .get(`production-periods/${periodId}/change-proposals`)
          .expect(200)
      ).body as { items: Array<{ state: string }> }
    ).items.filter((item) => item.state === 'open');

  /** Rejects every candidate, explains the gap with one manual line, submits and approves (second person). */
  const approveDay = async (periodId: string) => {
    const view = await env.view(periodId);
    const gap = view.slices[0].gap as string;
    await env
      .saveLines(
        view,
        env.rejectAllPlus(view, gap, reason),
        env.admin,
        periodId,
      )
      .expect(200);
    await env.submit(await env.view(periodId), env.admin, periodId).expect(200);
    await env
      .approve(await env.view(periodId), env.approver, periodId)
      .expect(200);
  };

  beforeAll(async () => {
    await env.start();
    const { unitA1 } = env.world;
    reason = await env.reasonCode('FEED');
    accountant = await env.unitUser(unitA1, 'production_accountant');
    checker = await env.unitUser(unitA1, 'production_accountant');
    await env.unitPolicy(unitA1, 'source_authority', COUNTER_AUTHORITY);
    counter = await env.signal({
      unitId: unitA1,
      semanticType: 'counter',
      from: plus(A, -HOUR),
      to: NEXT_DAY,
      maxGapSeconds: 9 * 3600,
    });
    await env.samples(counter, A, [
      [0, '1000'],
      [480, '1800'],
    ]);
    await env.recompute(env.periodA1);
    await env.runActuals();
    await approveDay(env.periodA1);
  });
  afterAll(() => env.stop());

  it('a sample corrected 10 days after the period end recomputes the approved day and opens a proposal (I12)', async () => {
    await lateCorrection('1850');
    expect(await sweepQueued()).toContain(env.periodA1);
    await env.runActuals();
    expect(await openProposals(env.periodA1)).toHaveLength(1);
  });

  it('with lateDataWindowDays 7 (written through the API, approved by a second person) the same lateness queues nothing', async () => {
    const drafted = await env
      .post(
        'source-authority/versions',
        {
          unitId: env.world.unitA1,
          measurementHierarchy: null,
          lateDataWindowDays: 7,
        },
        accountant,
      )
      .set('Idempotency-Key', randomUUID())
      .expect(201);
    const version = drafted.body as {
      id: string;
      policy: { lateDataWindowDays: number };
    };
    expect(version.policy.lateDataWindowDays).toBe(7);
    await env
      .post(
        `source-authority/versions/${version.id}/approve`,
        { reason: 'checked' },
        checker,
      )
      .set('Idempotency-Key', randomUUID())
      .expect(200);
    await lateCorrection('1860');
    expect(await sweepQueued()).not.toContain(env.periodA1);
  });

  it('a unit without an approved output, every-product version uses 45 days and the sweep does not throw (T13b.1)', async () => {
    // a product-restricted version is in force for A1 on top of the 7-day one: it sets no unit window
    await env.unitPolicy(env.world.unitA1, 'source_authority', {
      ...COUNTER_AUTHORITY,
      productId: env.products.p1,
      lateDataWindowDays: 7,
    });
    await lateCorrection('1870');
    await expect(sweepQueued()).resolves.toContain(env.periodA1);
  });
});
