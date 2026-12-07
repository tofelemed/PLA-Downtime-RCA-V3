import { GatewayStatusHandler } from '../../src/intake/adapters/mqtt/gateway/handlers/gateway-status.handler';
import { decodeMqttMessage } from '../../src/intake/adapters/mqtt/profiles';
import { RawObservation } from '../../src/intake/entities/raw-observation.entity';
import { contractSample, TOPIC } from '../fixtures/mqtt/gateway';
import { GatewayWorld } from './support/gateway-world';

const GATEWAY = 'mrn-hdpe-pi2mqtt-gw01';
const BOOT = '20261101T043512Z';
const EXT1_STOP = 'downtime:MRN-HDPE-EXT1-DT-20261103T1205Z';

/**
 * P3 3.3c, isolated proact_p3_test, `LEGACY_INTAKE_ENABLED` at its default (off): `gateway_status` (06 §3.4) keeps
 * one row per gateway and connection — online from a heartbeat, offline from the receive time of the Last Will,
 * which a retained redelivery never moves — and never touches a stop (T11: source health, not equipment). The
 * cases build on each other in order.
 */
describe('MQTT gateway status (P3 3.3c)', () => {
  const env = new GatewayWorld();

  beforeAll(() => env.start());
  afterAll(() => env.stop());

  it('heartbeat then Last Will: online, then offline from the receive time; open stops stay open', async () => {
    await env.deliver(TOPIC.downtime, env.fresh(4));
    const heartbeat = await env.deliver(TOPIC.status, contractSample(10), {
      receivedAt: '2026-11-03T12:06:01Z',
    });
    expect(heartbeat.outcome).toMatchObject({
      result: { status: 'applied', outcome: 'gateway_online' },
    });
    expect(await env.gatewayStatus(GATEWAY)).toMatchObject({
      connection_id: env.connection,
      state: 'ONLINE',
      boot_id: BOOT,
      published_at: new Date('2026-11-03T12:06:00Z'),
      received_at: new Date('2026-11-03T12:06:01Z'),
      heartbeat_interval_s: 60,
      pi_connected: true,
      buffered_messages: 0,
      offline_since: null,
    });
    await env.deliver(TOPIC.status, contractSample(11), {
      receivedAt: '2026-11-03T12:10:00Z',
      retained: true,
    });
    expect(await env.gatewayStatus(GATEWAY)).toMatchObject({
      state: 'OFFLINE',
      offline_since: new Date('2026-11-03T12:10:00Z'),
      boot_id: BOOT,
      received_at: new Date('2026-11-03T12:06:01Z'),
      published_at: new Date('2026-11-03T12:06:00Z'),
    });
    expect((await env.events(EXT1_STOP))[0].end_time).toBeNull();
  });

  it('a retained Last Will redelivered on our reconnect is a duplicate and keeps offline_since (review focus 4)', async () => {
    const again = await env.deliver(TOPIC.status, contractSample(11), {
      receivedAt: '2026-11-03T12:20:00Z',
      retained: true,
    });
    expect(again.accepted.status).toBe('duplicate');
    expect((await env.gatewayStatus(GATEWAY)).offline_since).toEqual(
      new Date('2026-11-03T12:10:00Z'),
    );
  });

  it('a later Last Will of the same boot is applied and still keeps the first offline_since', async () => {
    const later = await env.deliver(
      TOPIC.status,
      { ...contractSample(11), published_at: '2026-11-01T04:35:13Z' },
      { receivedAt: '2026-11-03T12:30:00Z', retained: true },
    );
    expect(later.outcome).toMatchObject({
      result: { status: 'applied', outcome: 'gateway_offline' },
    });
    expect(await env.gatewayStatus(GATEWAY)).toMatchObject({
      state: 'OFFLINE',
      offline_since: new Date('2026-11-03T12:10:00Z'),
    });
  });

  it('the next heartbeat brings it back online and clears offline_since; the stop is untouched', async () => {
    await env.deliver(
      TOPIC.status,
      {
        ...contractSample(10),
        boot_id: '20261103T123500Z',
        published_at: '2026-11-03T12:36:00Z',
        pi_connected: false,
        buffered_messages: 12,
      },
      { receivedAt: '2026-11-03T12:36:02Z' },
    );
    expect(await env.gatewayStatus(GATEWAY)).toMatchObject({
      state: 'ONLINE',
      boot_id: '20261103T123500Z',
      received_at: new Date('2026-11-03T12:36:02Z'),
      pi_connected: false,
      buffered_messages: 12,
      offline_since: null,
    });
    const [stop, ...others] = await env.events(EXT1_STOP);
    expect(others).toEqual([]);
    expect(stop).toMatchObject({ end_time: null, retracted_at: null });
  });

  it('an older heartbeat of any boot, or the Will of an older boot, handed straight to the handler changes nothing (3.7)', async () => {
    const handler = env.app.get(GatewayStatusHandler);
    const handle = async (payload: Record<string, unknown>, at: string) => {
      const packet = await env.packetOf(TOPIC.status, payload, env.connection, {
        receivedAt: at,
      });
      const decoded = decodeMqttMessage(packet);
      if (!decoded.ok) throw new Error(decoded.detail);
      return handler.handle({
        raw: new RawObservation(),
        envelope: decoded.envelope,
        canonicalEventId: null,
      });
    };
    const older = {
      ...contractSample(10),
      boot_id: '20261103T123500Z',
      published_at: '2026-11-03T12:35:30Z',
    };
    await handle(older, '2026-11-03T12:40:00Z');
    await handle(contractSample(11), '2026-11-03T12:41:00Z');
    // a delayed heartbeat of the older boot (published before the stored row) changes nothing either (fix wave)
    await handle(
      { ...contractSample(10), published_at: '2026-11-03T12:20:00Z' },
      '2026-11-03T12:42:00Z',
    );
    expect(await env.gatewayStatus(GATEWAY)).toMatchObject({
      state: 'ONLINE',
      boot_id: '20261103T123500Z',
      published_at: new Date('2026-11-03T12:36:00Z'),
      received_at: new Date('2026-11-03T12:36:02Z'),
      pi_connected: false,
      buffered_messages: 12,
      offline_since: null,
    });
  });
});
