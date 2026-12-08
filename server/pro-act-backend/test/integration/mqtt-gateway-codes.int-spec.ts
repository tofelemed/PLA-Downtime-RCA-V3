import { randomUUID } from 'crypto';
import { TOPIC } from '../fixtures/mqtt/gateway';
import { GatewayWorld } from './support/gateway-world';

const POLY1_STOP = 'downtime:MRN-HDPE-POLY1-DT-20261104T0550Z';
const SHIFT_DAY = 'pla:MRN-HDPE-EXT1-PLA-20261103-SHIFT-DAY';
const DAILY = 'pla:MRN-HDPE-EXT1-PLA-20261104-DAILY';

/**
 * P3 3.4, isolated proact_p3_test (06 §4.2, owner decision N1): gateway codes go through the connection's alias
 * table; an unknown unit is quarantined (bind an alias, then replay), an unknown equipment, reason or product is kept
 * beside the stored event; a complete PLA split codes the loss; a later revision codes a stop nobody has coded and
 * re-codes coding the source itself set, never a person's. The cases build on each other in order.
 */
describe('MQTT gateway code mapping and the alias table (P3 3.4)', () => {
  const env = new GatewayWorld();

  // the accounting world runs every migration and seeds plans, profiles and a calendar: close to 300 s on a busy host
  // MECH-OLD, retired 1 Nov, is seeded before the first delivery: the code resolver caches the library for 60 s
  beforeAll(async () => {
    await env.start();
    await env.rows(
      `INSERT INTO "reason_codes" ("code", "name", "is_active", "effective_to", "tenant_id")
       VALUES ('MECH-OLD', 'Mechanical (old)', false, '2026-11-01T00:00:00Z', $1)`,
      [env.world.tenantA],
    );
  }, 600_000);
  afterAll(() => env.stop());

  /** A person of the plant (a manager on Extruder1) codes the event through the v2 PATCH. */
  async function personCodes(eventRowId: string, reasonCode: string) {
    const omid = await env.unitUser(env.extruder1);
    const current = await env.get(`production-events/${eventRowId}`, omid);
    await env
      .patch(
        `production-events/${eventRowId}`,
        { reasonCodeId: env.reasons[reasonCode] },
        String(current.headers.etag),
        omid,
      )
      .expect(200);
  }

  it('an unknown reason (PROC-KILL) creates the POLY1 stop uncoded with an open unknown_code item', async () => {
    await env.deliver(
      TOPIC.downtime,
      env.fresh(7, { reason_code: 'PROC-KILL' }),
    );
    expect((await env.events(POLY1_STOP))[0]).toMatchObject({
      reason_code_id: null,
      coding_state: 'uncoded',
    });
    expect(await env.openExceptions('unknown_code')).toEqual([
      expect.objectContaining({
        detail: expect.objectContaining({ delivered: 'PROC-KILL' }) as unknown,
      }),
    ]);
  });

  it('a later revision with a reason codes a stop nobody has coded yet (06 §3.2)', async () => {
    const stop = { event_id: 'MRN-HDPE-POLY1-DT-20261104T0550Z-2' };
    await env.deliver(TOPIC.downtime, env.fresh(7, stop));
    await env.deliver(
      TOPIC.downtime,
      env.fresh(7, { ...stop, event_revision: 2, reason_code: 'PROC-SCREEN' }),
    );
    const [event] = await env.events(`downtime:${stop.event_id}`);
    expect(event).toMatchObject({
      reason_code_id: env.reasons['PROC-SCREEN'],
      coding_state: 'coded',
    });
    expect((await env.codings(event.id)).map((row) => row.author_id)).toEqual([
      null,
      null,
    ]);
  });

  it('an unknown equipment keeps the stop on the unit with an open unknown_equipment item', async () => {
    const stopId = 'MRN-HDPE-EXT1-DT-20261103T1205Z-XX';
    await env.deliver(
      TOPIC.downtime,
      env.fresh(4, { event_id: stopId, equipment_code: 'EXT1-XX' }),
    );
    expect((await env.events(`downtime:${stopId}`))[0]).toMatchObject({
      unit_id: env.extruder1,
      asset_id: null,
      reason_code_id: env.reasons['MECH-VIBRATION'],
    });
    expect(await env.openExceptions('unknown_equipment')).toEqual([
      expect.objectContaining({
        source_object_id: `downtime:${stopId}`,
        detail: expect.objectContaining({ delivered: 'EXT1-XX' }) as unknown,
      }),
    ]);
  });

  it('unit EXT1 is quarantined unknown_unit; after alias EXT1 → Extruder1 a replay creates the stop', async () => {
    await env.deliver(TOPIC.downtime, env.fresh(4, { unit_code: 'EXT1' }));
    const [exception] = await env.openExceptions('unknown_unit');
    await env
      .post(`connections/${env.connection}/code-aliases`, {
        field: 'unit',
        sourceCode: 'EXT1',
        targetCode: 'Extruder1',
      })
      .expect(201);
    await env.replayException(exception.id);
    expect(
      (await env.events('downtime:MRN-HDPE-EXT1-DT-20261103T1205Z'))[0].unit_id,
    ).toBe(env.extruder1);
    expect(await env.openExceptions('unknown_unit')).toEqual([]);
  });

  it('sample 1 is created coded with the split; sample 2 is created uncoded with its split kept as a source fact', async () => {
    await env.deliver(TOPIC.pla, env.fresh(1));
    const [shift] = await env.events(SHIFT_DAY);
    expect(shift).toMatchObject({
      reason_code_id: env.reasons['MECH-VIBRATION'],
      reason_weights: [
        expect.objectContaining({ weight: '0.80136986' }),
        expect.objectContaining({ weight: '0.19863014' }),
      ],
    });
    await env.deliver(TOPIC.pla, env.fresh(2));
    const [daily] = await env.events(DAILY);
    expect(daily.reason_code_id).toBeNull();
    expect(await env.latestSourceFacts(daily.id)).toMatchObject({
      reasonSplit: [
        { reasonCode: 'FEED-STARVED', share: 0.5 },
        { reasonCode: 'PROC-SCREEN', share: 0.35 },
      ],
    });
  });

  it('N1: sample 3 (rev 2 with a new split) replaces sample 1 source-set split, one coding history with both entries', async () => {
    await env.deliver(TOPIC.pla, env.fresh(3));
    const [shift] = await env.events(SHIFT_DAY);
    expect(shift.reason_weights).toEqual([
      expect.objectContaining({ weight: '0.91406250' }),
      expect.objectContaining({ weight: '0.08593750' }),
    ]);
    const codings = await env.codings(shift.id);
    expect(codings.map((row) => [row.revision, row.author_id])).toEqual([
      [1, null],
      [2, null],
    ]);
    expect(codings[1].reason).toMatch(/source revision/);
    expect(await env.reviewItems(shift.id)).not.toContainEqual(
      expect.objectContaining({ kind: 'source_reason_changed' }),
    );
  });

  it("N1: the same rev 2 after omid coded the event leaves omid's coding and opens source_reason_changed", async () => {
    const eventId = 'MRN-HDPE-EXT1-PLA-20261103-SHIFT-DAY-B';
    await env.deliver(TOPIC.pla, env.fresh(1, { event_id: eventId }));
    const [created] = await env.events(`pla:${eventId}`);
    await personCodes(created.id, 'FEED-STARVED');
    await env.deliver(TOPIC.pla, env.fresh(3, { event_id: eventId }));
    const [event] = await env.events(`pla:${eventId}`);
    expect(event).toMatchObject({
      reason_code_id: env.reasons['FEED-STARVED'],
      source_event_revision: 2,
    });
    expect(await env.reviewItems(event.id)).toContainEqual({
      kind: 'source_reason_changed',
      field: 'reason',
      state: 'open',
    });
  });

  it('N1: a corrected capacity loss replaces the source-set fraction; against a person it opens an item instead', async () => {
    const owned = 'MRN-HDPE-EXT1-DT-20261105T0800Z';
    const partial = { impact: 'partial', equipment_code: 'EXT1-GP' };
    await env.deliver(
      TOPIC.downtime,
      env.fresh(4, {
        ...partial,
        event_id: owned,
        capacity_loss_fraction: 0.4,
      }),
    );
    await env.deliver(
      TOPIC.downtime,
      env.fresh(4, {
        ...partial,
        event_id: owned,
        event_revision: 2,
        capacity_loss_fraction: 0.25,
      }),
    );
    expect((await env.events(`downtime:${owned}`))[0].impact_fraction).toBe(
      0.25,
    );
    const kept = 'MRN-HDPE-EXT1-DT-20261105T0900Z';
    await env.deliver(
      TOPIC.downtime,
      env.fresh(4, { ...partial, event_id: kept, capacity_loss_fraction: 0.4 }),
    );
    const [stop] = await env.events(`downtime:${kept}`);
    await personCodes(stop.id, 'PROC-SCREEN');
    await env.deliver(
      TOPIC.downtime,
      env.fresh(4, {
        ...partial,
        event_id: kept,
        event_revision: 2,
        capacity_loss_fraction: 0.25,
      }),
    );
    expect((await env.events(`downtime:${kept}`))[0].impact_fraction).toBe(0.4);
    expect(await env.reviewItems(stop.id)).toContainEqual({
      kind: 'source_reason_changed',
      field: 'impactFraction',
      state: 'open',
    });
  });

  it('an unknown product is a linked unknown_product, the productCode fact keeping the delivered code', async () => {
    const eventId = 'MRN-HDPE-EXT1-PLA-20261103-SHIFT-DAY-P';
    await env.deliver(
      TOPIC.pla,
      env.fresh(1, { event_id: eventId, product_code: 'HD9999' }),
    );
    const [event] = await env.events(`pla:${eventId}`);
    expect(await env.latestSourceFacts(event.id)).toMatchObject({
      productCode: 'HD9999',
    });
    expect(await env.openExceptions('unknown_product')).toEqual([
      expect.objectContaining({ source_object_id: `pla:${eventId}` }),
    ]);
  });

  it('5.3a T3a.1: an organisation grade the plant has not enabled is unknown_product; once enabled it resolves', async () => {
    const trainB = randomUUID();
    await env.rows(
      `INSERT INTO products (id, name, code, tenant_id, organization_id)
       SELECT $1, 'TRAIN-B', 'TRAIN-B', NULL, t.organization_id::text FROM tenants t WHERE t.id = $2`,
      [trainB, env.world.tenantA],
    );
    const before = 'MRN-HDPE-EXT1-PLA-20261103-SHIFT-DAY-ORG1';
    await env.deliver(
      TOPIC.pla,
      env.fresh(1, { event_id: before, product_code: 'TRAIN-B' }),
    );
    expect(await env.openExceptions('unknown_product')).toContainEqual(
      expect.objectContaining({ source_object_id: `pla:${before}` }),
    );
    await env
      .http()
      .put(`/api/v2/products/${trainB}/plant-enablement`)
      .set('Authorization', `Bearer ${env.admin}`)
      .set('Idempotency-Key', randomUUID())
      .expect(200);
    const after = 'MRN-HDPE-EXT1-PLA-20261103-SHIFT-DAY-ORG2';
    await env.deliver(
      TOPIC.pla,
      env.fresh(1, { event_id: after, product_code: 'TRAIN-B' }),
    );
    expect(await env.openExceptions('unknown_product')).not.toContainEqual(
      expect.objectContaining({ source_object_id: `pla:${after}` }),
    );
  });

  it('an alias to a code the plant does not have is 422 ALIAS_TARGET_UNKNOWN', async () => {
    const res = await env
      .post(`connections/${env.connection}/code-aliases`, {
        field: 'unit',
        sourceCode: 'EXT2',
        targetCode: 'Extruder2',
      })
      .expect(422);
    expect((res.body as { code: string }).code).toBe('ALIAS_TARGET_UNKNOWN');
  });

  it('the same source code again is 409 ALIAS_EXISTS; the list shows the alias; DELETE removes it (204)', async () => {
    const res = await env
      .post(`connections/${env.connection}/code-aliases`, {
        field: 'unit',
        sourceCode: 'ext1',
        targetCode: 'Extruder1',
      })
      .expect(409);
    expect((res.body as { code: string }).code).toBe('ALIAS_EXISTS');
    const list = await env
      .get(`connections/${env.connection}/code-aliases`)
      .expect(200);
    const items = (
      list.body as { items: Array<{ id: string; sourceCode: string }> }
    ).items;
    expect(items.map((item) => item.sourceCode)).toEqual(['EXT1']);
    await env
      .http()
      .delete(
        `/api/v2/connections/${env.connection}/code-aliases/${items[0].id}`,
      )
      .set('Authorization', `Bearer ${env.admin}`)
      .expect(204);
    const after = await env
      .get(`connections/${env.connection}/code-aliases`)
      .expect(200);
    expect((after.body as { items: unknown[] }).items).toEqual([]);
  });
  it('P7 7.6: a retired reason (MECH-OLD) stores the stop uncoded; the unknown_code item says it is retired', async () => {
    const stopId = 'MRN-HDPE-POLY1-DT-20261104T0550Z-OLD';
    await env.deliver(
      TOPIC.downtime,
      env.fresh(7, { event_id: stopId, reason_code: 'MECH-OLD' }),
    );
    expect((await env.events(`downtime:${stopId}`))[0]).toMatchObject({
      reason_code_id: null,
      coding_state: 'uncoded',
    });
    const items = await env.openExceptions('unknown_code');
    expect(
      items.find((item) => item.source_object_id === `downtime:${stopId}`),
    ).toMatchObject({
      detail: expect.objectContaining({
        delivered: 'MECH-OLD',
        notUsable: 'retired',
      }) as unknown,
    });
  });
});
