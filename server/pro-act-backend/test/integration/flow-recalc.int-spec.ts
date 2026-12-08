import { A, HOUR } from './support/actuals-world';
import { AccountingWorld, plus } from './support/accounting-world';

/**
 * F03 (7.7c) on real Postgres: A2 feeds A1 directly, and A3 then feeds A2 through a 100 t buffer (draw 100 t/h,
 * refill 50 t/h: a 2 h horizon). A flow route or buffer level names its downstream unit; its change now also
 * recalculates every unit further downstream (A1's starvation moves with A2's supply). A recorded A3 stop requests A2
 * and A1 to the stop end plus the buffer horizon; closing an open one requests them open-ended.
 */
describe('flow changes recalculate the downstream closure (7.7c, F03)', () => {
  const env = new AccountingWorld();
  let periodA1 = '';

  const route = async (from: string, to: string, key: string, extra = {}) => {
    const created = await env
      .post('flow-routes', {
        fromUnitId: from,
        toUnitId: to,
        effectiveFrom: '2026-01-01T00:00:00Z',
        ...extra,
      })
      .set('Idempotency-Key', `fr7c-create-${key}`)
      .expect(201);
    return (created.body as { id: string }).id;
  };
  const approve = (id: string, key: string) =>
    env
      .post(`flow-routes/${id}/approve`, {}, env.approver)
      .set('Idempotency-Key', `fr7c-approve-${key}`);

  /** recompute jobs the baseline consumer queued for the period (any state) */
  const baselineJobs = async (periodId: string) => {
    const [row] = await env.rows<{ n: string }>(
      `SELECT count(*)::text AS "n" FROM "actuals_jobs"
        WHERE "period_id" = $1 AND "request"->>'trigger' = 'profile_baseline_changed'`,
      [periodId],
    );
    return Number(row.n);
  };

  beforeAll(async () => {
    await env.start();
    await env.approvedPlan(env.world.unitA1);
    await env.materialize([env.world.unitA1]);
    periodA1 = await env.periodId(env.world.unitA1, A);
    await approve(
      await route(env.world.unitA2, env.world.unitA1, 'a2a1'),
      'a2a1',
    ).expect(200);
    await env.settle();
  });
  afterAll(() => env.stop());

  it('approving A3 → A2 (names A2) recalculates A1 downstream of it too (F03; before: A2 only)', async () => {
    const before = await baselineJobs(periodA1);
    await approve(
      await route(env.world.unitA3, env.world.unitA2, 'a3a2', {
        bufferName: 'Silo S-7',
        usableInventory: '100',
        inventoryUom: 't',
        drawRatePerHour: '100',
        refillRatePerHour: '50',
      }),
      'a3a2',
    ).expect(200);
    await env.settle();
    expect(await baselineJobs(periodA1)).toBe(before + 1);
  });

  it('a buffer level on A3 → A2 recalculates A1 downstream of the buffer', async () => {
    const before = await baselineJobs(periodA1);
    await env
      .post('buffer-levels', {
        fromUnitId: env.world.unitA3,
        toUnitId: env.world.unitA2,
        observedAt: plus(A, 2 * HOUR),
        level: '60',
        uom: 't',
      })
      .set('Idempotency-Key', 'fr7c-level')
      .expect(201);
    await env.settle();
    expect(await baselineJobs(periodA1)).toBe(before + 1);
  });

  /** recalculation requests of the window starting `from`, newest first: unit ids and end */
  const requestsFrom = (from: string) =>
    env.rows<{ unit_ids: string[]; to: string | null }>(
      `SELECT ARRAY(SELECT jsonb_array_elements_text("payload"->'unitIds')) AS "unit_ids", "payload"->>'to' AS "to"
         FROM "outbox" WHERE "type" = 'PeriodRecalculateRequested' AND "payload"->>'from' = $1
        ORDER BY "id" DESC`,
      [from],
    );

  it('a recorded A3 stop requests A3, A2 and A1 to its end + the 2 h buffer horizon (event-change closure)', async () => {
    const start = '2026-11-02T02:30:00.000Z';
    await env
      .post('production-events', {
        unitId: env.world.unitA3,
        startTime: start,
        endTime: plus(start, 2 * HOUR),
        physicalType: 'downtime',
        description: 'test reactor stop',
      })
      .expect(201);
    await env.relay();
    const [request] = await requestsFrom(start);
    expect(request.to).toBe(plus(start, 4 * HOUR));
    expect(request.unit_ids).toEqual(
      expect.arrayContaining([
        env.world.unitA1,
        env.world.unitA2,
        env.world.unitA3,
      ]),
    );
  });

  it('closing an open A3 stop requests A3, A2 and A1 from the stop start, open-ended (event-change closure)', async () => {
    const start = '2026-11-01T02:30:00.000Z';
    const created = await env
      .post('production-events', {
        unitId: env.world.unitA3,
        startTime: start,
        physicalType: 'downtime',
        description: 'test open reactor stop',
      })
      .expect(201);
    const event = created.body as { id: string; rowVersion: number };
    await env.relay();
    const before = (await requestsFrom(start)).length;
    const end = plus(start, 2 * HOUR);
    await env
      .post(`production-events/${event.id}/close`, {
        endTime: end,
        reason: 'test close',
      })
      .set('If-Match', `"${event.rowVersion}"`)
      .set('Idempotency-Key', 'fr7c-close')
      .expect(200);
    await env.relay();
    // the event was open, so its affected window has no end (event-change.notifier): the request runs from the
    // stop start on, which covers the stop end and the buffer horizon
    const requests = await requestsFrom(start);
    expect(requests).toHaveLength(before + 1);
    expect(requests[0].to).toBeNull();
    expect(requests[0].unit_ids).toEqual(
      expect.arrayContaining([
        env.world.unitA1,
        env.world.unitA2,
        env.world.unitA3,
      ]),
    );
  });
});
