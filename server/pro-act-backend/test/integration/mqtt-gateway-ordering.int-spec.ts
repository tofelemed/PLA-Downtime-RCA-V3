import {
  contractSample,
  TOPIC,
  withPublishedAt,
} from '../fixtures/mqtt/gateway';
import { GatewayWorld } from './support/gateway-world';

const EXT1_STOP = 'downtime:MRN-HDPE-EXT1-DT-20261103T1205Z';
const POLY1_STOP = 'downtime:MRN-HDPE-POLY1-DT-20261104T0550Z';

/** A receive time `seconds` after `WORLD_NOW`, so raw rows order by arrival. */
const at = (seconds: number) =>
  new Date(GatewayWorld.WORLD_NOW.getTime() + seconds * 1000).toISOString();

/**
 * P3 3.5, isolated proact_p3_test: ingestion correctness of the gateway — revision first (R3, I02), the same revision
 * with other content (I01), a restart resend (review focus 1), one event per connection (I03), an instant without
 * offset (R4) and CANCELLED as terminal per event id (controller ruling). The cases build on each other in order.
 */
describe('MQTT gateway ingestion ordering (P3 3.5)', () => {
  const env = new GatewayWorld();

  // the accounting world runs every migration and seeds plans, profiles and a calendar: close to 300 s on a busy host
  beforeAll(() => env.start(), 600_000);
  afterAll(() => env.stop());

  it('R3: samples 4 → 6 → 5 end the stop at 12:30:03Z (1500 s); the late revision 2 is out of order', async () => {
    for (const [i, n] of [4, 6, 5].entries()) {
      await env.deliver(TOPIC.downtime, env.fresh(n), {
        receivedAt: at(i + 1),
      });
    }
    const [stop] = await env.events(EXT1_STOP);
    expect([stop.end_time, stop.duration_seconds]).toEqual([
      new Date('2026-11-03T12:30:03Z'),
      1500,
    ]);
    expect(await env.rawOutcomes(EXT1_STOP)).toEqual([
      'accepted',
      'revision',
      'stale',
    ]);
  });

  it('I01: on a second stop, revision 2 again with end 12:31:03Z is order_conflict and changes nothing', async () => {
    const second = { event_id: 'MRN-HDPE-EXT1-DT-20261103T1205Z-2' }; // stored revision must be 2, not 3
    await env.deliver(TOPIC.downtime, env.fresh(4, second), {
      receivedAt: at(11),
    });
    await env.deliver(TOPIC.downtime, env.fresh(5, second), {
      receivedAt: at(12),
    });
    await env.deliver(
      TOPIC.downtime,
      env.fresh(5, { ...second, end_time: '2026-11-03T12:31:03Z' }),
      { receivedAt: at(13) },
    );
    expect(await env.openExceptions('order_conflict')).toEqual([
      expect.objectContaining({
        detail: expect.objectContaining({
          sourceRevision: '2',
          reason:
            'Same source revision 2 with different content; the stored version was kept',
        }) as unknown,
      }),
    ]);
    expect((await env.events(`${EXT1_STOP}-2`))[0].end_time).toEqual(
      new Date('2026-11-03T12:32:03Z'),
    );
  });

  it('a gateway restart re-sends sample 6 with a new published_at: duplicate (review focus 1)', async () => {
    const restamped = withPublishedAt(
      contractSample(6),
      new Date(GatewayWorld.WORLD_NOW.getTime() + 5 * 60_000), // later than the stored copy
    );
    const sent = await env.deliver(TOPIC.downtime, restamped, {
      receivedAt: '2026-11-06T00:05:01Z',
    });
    expect(sent.accepted.status).toBe('duplicate');
  });

  it('I03: the same event_id on two connections of one plant makes two stops', async () => {
    await env.deliver(TOPIC.downtime, env.fresh(4), {
      connectionId: env.connectionB,
      receivedAt: at(21),
    });
    const connections = (await env.events(EXT1_STOP)).map(
      (e) => e.source_connection_id,
    );
    expect(connections.sort()).toEqual(
      [env.connection, env.connectionB].sort(),
    );
  });

  it('R4: a start_time without offset is quarantined schema_invalid naming /start_time; nothing is created', async () => {
    const sent = await env.deliver(
      TOPIC.downtime,
      env.fresh(7, { start_time: '2026-11-04T09:20:12' }),
      { receivedAt: at(31) },
    );
    expect([sent.accepted.status, sent.outcome]).toEqual(['invalid', null]);
    const [invalid] = await env.openExceptions('schema_invalid');
    expect(String(invalid.detail.reason)).toContain('/start_time');
    expect(await env.events(POLY1_STOP)).toEqual([]);
  });

  it('CANCELLED is terminal: revision 3 after the CANCELLED revision 2 keeps the stop retracted and opens order_conflict', async () => {
    const third = { event_id: 'MRN-HDPE-EXT1-DT-20261103T1205Z-3' };
    await env.deliver(TOPIC.downtime, env.fresh(4, third), {
      receivedAt: at(41),
    });
    await env.deliver(
      TOPIC.downtime,
      env.fresh(5, { ...third, status: 'CANCELLED' }),
      { receivedAt: at(42) },
    );
    const late = await env.deliver(TOPIC.downtime, env.fresh(6, third), {
      receivedAt: at(43),
    });
    expect(late.outcome).toMatchObject({
      result: { status: 'quarantined', errorCode: 'order_conflict' },
    });
    const [stop, ...others] = await env.events(`${EXT1_STOP}-3`);
    expect(others).toEqual([]);
    // CANCELLED retracts the stop as revision 1 left it (open): the cancelled revision's end_time is not applied
    expect(stop).toMatchObject({
      physical_state: 'retracted',
      source_event_revision: 2,
      end_time: null,
    });
    const conflicts = (await env.openExceptions('order_conflict')).filter(
      (row) => row.source_object_id === `${EXT1_STOP}-3`,
    );
    expect(conflicts).toEqual([
      expect.objectContaining({
        detail: expect.objectContaining({
          reason:
            'Revision 3 arrived after the event was cancelled at revision 2; the event stays retracted',
          sourceRevision: '3',
        }) as unknown,
      }),
    ]);
  });
});
