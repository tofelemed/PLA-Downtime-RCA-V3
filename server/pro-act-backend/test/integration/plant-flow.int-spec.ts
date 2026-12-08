import { Dec } from '../../src/domain/actuals/decimal';
import { A, B, HOUR } from './support/actuals-world';
import { AccountingWorld, LineBody, plus } from './support/accounting-world';
import { ApiError } from './support/plan-world';

type Line = LineBody & { flags: string[] };

/**
 * SME E2 on real Postgres: unit A2 feeds A1 through 100 t of usable buffer drawn at 100 t/h (1 h of
 * cover; A1 runs at 100 t/h). A 3 h stop of A2 starves A1 for 2 h: 200 t of A1 availability loss charged
 * to the A2 stop (`upstream_starvation`, origin A2). The map refuses a cycle and a buffer level in
 * another unit; the site-loss report counts A1 (the boundary) and keeps A2 as an upstream unit.
 */
describe('plant flow and buffers (SME E2)', () => {
  const env = new AccountingWorld();
  let periodA1 = '';
  let stopId = '';

  const route = async (from: string, to: string, key: string, extra = {}) => {
    const created = await env
      .post('flow-routes', {
        fromUnitId: from,
        toUnitId: to,
        bufferName: 'Silo S-1',
        usableInventory: '100',
        inventoryUom: 't',
        drawRatePerHour: '100',
        // 7.7b (F05): a new buffered route needs its refill rate; 50 t/h refills the 100 t in 2 h
        refillRatePerHour: '50',
        effectiveFrom: '2026-01-01T00:00:00Z',
        ...extra,
      })
      .set('Idempotency-Key', `fr-create-${key}`)
      .expect(201);
    return (created.body as { id: string }).id;
  };
  const approve = (id: string, key: string) =>
    env
      .post(`flow-routes/${id}/approve`, {}, env.approver)
      .set('Idempotency-Key', `fr-approve-${key}`);

  beforeAll(async () => {
    await env.start();
    await env.approvedPlan(env.world.unitA1);
    await env.materialize([env.world.unitA1]);
    periodA1 = await env.periodId(env.world.unitA1, A);
    await env.outputEvent(env.world.unitA1, A, B, '500');
  });
  afterAll(() => env.stop());

  it('approves a route by another user and refuses a cycle and an incomplete buffer', async () => {
    await approve(
      await route(env.world.unitA2, env.world.unitA1, 'a2a1'),
      'a2a1',
    ).expect(200);
    const back = await approve(
      await route(env.world.unitA1, env.world.unitA2, 'a1a2', {
        usableInventory: null,
        inventoryUom: null,
        drawRatePerHour: null,
      }),
      'a1a2',
    ).expect(422);
    expect((back.body as ApiError).code).toBe('FLOW_CYCLE');
    const incomplete = await env
      .post('flow-routes', {
        fromUnitId: env.world.unitA3,
        toUnitId: env.world.unitA1,
        usableInventory: '50',
        effectiveFrom: '2026-01-01T00:00:00Z',
      })
      .set('Idempotency-Key', 'fr-incomplete')
      .expect(422);
    expect((incomplete.body as ApiError).code).toBe('BUFFER_INCOMPLETE');
  });

  it('refuses a buffer level in another unit than the buffer', async () => {
    const response = await env
      .post('buffer-levels', {
        fromUnitId: env.world.unitA2,
        toUnitId: env.world.unitA1,
        observedAt: A,
        level: '80',
        uom: 'm3',
      })
      .set('Idempotency-Key', 'bl-uom')
      .expect(422);
    expect((response.body as ApiError).code).toBe('UOM_MISMATCH');
  });

  it('a 3 h upstream stop starves A1 for 2 h after 1 h of cover: 200 t charged to the upstream stop', async () => {
    stopId = await env.lossEvent(env.world.unitA2, plus(A, HOUR), 3, {
      description: 'test reactor trip',
    });
    await env.relay();
    await env.recompute(periodA1);
    const lines = (
      (await env.accounting(periodA1)).data.lines as Line[]
    ).filter(
      (l) => l.ledger === 'capacity' && l.flags.includes('upstream_starvation'),
    );
    const total = lines.reduce((s, l) => s.plus(l.quantity), new Dec(0));
    expect(total.toString()).toBe('200');
    expect(lines.every((l) => l.causeEventId === stopId)).toBe(true);
    expect(lines[0].flags).toContain(`origin_unit:${env.world.unitA2}`);
  });

  it('consolidates at the site boundary: A1 counts, A2 is upstream', async () => {
    const response = await env
      .get(`reports/site-loss?from=${A}&to=${B}&ledger=capacity`)
      .expect(200);
    const data = (
      response.body as {
        data: {
          boundaryUnitIds: string[];
          byOrigin: Array<{ originUnitId: string; quantity: string }>;
        };
      }
    ).data;
    expect(data.boundaryUnitIds).toContain(env.world.unitA1);
    const fromA2 = data.byOrigin.find(
      (o) => o.originUnitId === env.world.unitA2,
    );
    expect(fromA2?.quantity).toBe('200');
  });

  it('5.7b (F02): an alternate route out of A1 keeps it in the site total; flagged off, A1 is left out', async () => {
    await approve(
      await route(env.world.unitA1, env.world.unitA3, 'a1a3-alt', {
        routeRole: 'alternate',
        bufferName: null,
        usableInventory: null,
        inventoryUom: null,
        drawRatePerHour: null,
      }),
      'a1a3-alt',
    ).expect(200);
    const site = async () =>
      (
        (
          await env
            .get(`reports/site-loss?from=${A}&to=${B}&ledger=capacity`)
            .expect(200)
        ).body as {
          data: {
            boundaryUnitIds: string[];
            upstreamUnitIds: string[];
            siteTotals: Array<{ quantity: string }>;
          };
        }
      ).data;
    const withAlternate = await site();
    expect(withAlternate.boundaryUnitIds).toContain(env.world.unitA1);
    expect(withAlternate.upstreamUnitIds).not.toContain(env.world.unitA1);
    await env.rows(
      `UPDATE "units" SET "counts_in_plant_total" = false WHERE "id" = $1`,
      [env.world.unitA1],
    );
    await env.rows(
      `UPDATE "units" SET "counts_in_plant_total" = true WHERE "id" = ANY($1::uuid[])`,
      [[env.world.unitA2, env.world.unitA3]],
    );
    const flaggedOff = await site();
    expect(flaggedOff.boundaryUnitIds).not.toContain(env.world.unitA1);
    expect(flaggedOff.siteTotals).toEqual([]);
  });

  it('7.7a (F06): an ongoing A2 stop is charged on its own: 100 t (cover to the period end), the closed stop keeps 200 t', async () => {
    const response = await env
      .post('production-events', {
        unitId: env.world.unitA2,
        startTime: plus(A, 6 * HOUR),
        physicalType: 'downtime',
        description: 'test ongoing reactor stop',
      })
      .expect(201);
    const openId = (response.body as { id: string }).id;
    await env.relay();
    await env.recompute(periodA1);
    const lines = (
      (await env.accounting(periodA1)).data.lines as Line[]
    ).filter(
      (l) => l.ledger === 'capacity' && l.flags.includes('upstream_starvation'),
    );
    const sumOf = (id: string) =>
      lines
        .filter((l) => l.causeEventId === id)
        .reduce((s, l) => s.plus(l.quantity), new Dec(0))
        .toString();
    // a period that is not running is measured to its end (asOf = period end): starved A+7h → A+8h at 100 t/h
    expect(sumOf(stopId)).toBe('200');
    expect(sumOf(openId)).toBe('100');
  });

  it('7.7b (F05): a route draft with a buffer and no refill rate is 422 BUFFER_REFILL_REQUIRED', async () => {
    const response = await env
      .post('flow-routes', {
        fromUnitId: env.world.unitA2,
        toUnitId: env.world.unitA3,
        usableInventory: '28',
        inventoryUom: 't',
        drawRatePerHour: '28',
        effectiveFrom: '2026-01-01T00:00:00Z',
      })
      .set('Idempotency-Key', 'fr-no-refill')
      .expect(422);
    expect((response.body as ApiError).code).toBe('BUFFER_REFILL_REQUIRED');
  });

  it('security review of 7.7b: a refill slower than 168 h is 422 BUFFER_REFILL_TOO_SLOW', async () => {
    const response = await env
      .post('flow-routes', {
        fromUnitId: env.world.unitA2,
        toUnitId: env.world.unitA3,
        usableInventory: '28',
        inventoryUom: 't',
        drawRatePerHour: '28',
        refillRatePerHour: '0.0001',
        effectiveFrom: '2026-01-01T00:00:00Z',
      })
      .set('Idempotency-Key', 'fr-slow-refill')
      .expect(422);
    expect((response.body as ApiError).code).toBe('BUFFER_REFILL_TOO_SLOW');
  });

  it('7.7b (F04): approving a second partial feed that brings Σ shares to 1.2 is 422 FEED_SHARES_EXCEED_ONE', async () => {
    const partial = {
      feedShare: '0.6',
      bufferName: null,
      usableInventory: null,
      inventoryUom: null,
      drawRatePerHour: null,
    };
    await approve(
      await route(env.world.unitA2, env.world.unitA3, 'a2a3-share', partial),
      'a2a3-share',
    ).expect(200);
    const second = await approve(
      await route(env.world.unitA1, env.world.unitA3, 'a1a3-share', partial),
      'a1a3-share',
    ).expect(422);
    expect((second.body as ApiError).code).toBe('FEED_SHARES_EXCEED_ONE');
  });

  const recalcRequests = (unitId: string, from: string) =>
    env.rows<{ unit_ids: string[]; to: string | null }>(
      `SELECT ARRAY(SELECT jsonb_array_elements_text("payload"->'unitIds')) AS "unit_ids", "payload"->>'to' AS "to"
         FROM "outbox" WHERE "type" = 'PeriodRecalculateRequested' AND "payload"->>'from' = $2
          AND "payload"->'unitIds' ? $1`,
      [unitId, from],
    );

  it('7.7b blocker T7b.3: an upstream slowdown requests the downstream unit recalculation too', async () => {
    const start = plus(B, 48 * HOUR);
    await env
      .post('production-events', {
        unitId: env.world.unitA2,
        startTime: start,
        endTime: plus(start, 2 * HOUR),
        physicalType: 'slowdown',
        impactMode: 'fractional',
        impactFraction: '0.4',
        description: 'test reactor slowdown',
      })
      .expect(201);
    await env.relay();
    const requests = await recalcRequests(
      env.world.unitA1,
      new Date(start).toISOString(),
    );
    expect(requests.length).toBeGreaterThan(0);
    expect(requests[0].unit_ids).toEqual(
      expect.arrayContaining([env.world.unitA1, env.world.unitA2]),
    );
  });

  it('7.7b (D-P7-8): a stop on the buffered route (usable 100 t, refill 50 t/h) requests the downstream recalc to the stop end + 2 h', async () => {
    const start = plus(B, 72 * HOUR);
    await env.lossEvent(env.world.unitA2, start, 1);
    await env.relay();
    const requests = await recalcRequests(
      env.world.unitA1,
      new Date(start).toISOString(),
    );
    expect(requests.map((r) => r.to)).toContain(
      new Date(plus(start, 3 * HOUR)).toISOString(),
    );
  });
});
