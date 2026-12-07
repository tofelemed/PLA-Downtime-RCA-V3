import { FeedMonitorService } from '../../src/intake/adapters/mqtt/gateway/monitoring/feed-monitor.service';
import { contractSample, TOPIC } from '../fixtures/mqtt/gateway';
import { GatewayWorld } from './support/gateway-world';
import { publishHdpeCalendar } from './support/hdpe-calendar';

interface HealthBody {
  gateways: Array<Record<string, unknown>>;
  arrivals: Array<Record<string, unknown>>;
  pointIssues: Array<Record<string, unknown>>;
  alerts: Array<Record<string, unknown>>;
}

/**
 * P3 3.7 (I15), isolated proact_p3_test: the feed monitor over the HDPE-TRAIN calendar (Day 02:30Z–14:30Z / Night
 * 14:30Z–02:30Z, instances 1–5 Nov 2026 materialised) raises a missing PLA once per shift and clears it when the
 * declaration arrives; the connection's gateway health shows the gateway, the arrivals and the open alerts. The
 * cases build on each other in order.
 */
describe('MQTT feed monitor and gateway health (P3 3.7)', () => {
  const env = new GatewayWorld();
  let monitor: FeedMonitorService;

  beforeAll(async () => {
    await env.start();
    await publishHdpeCalendar(env);
    monitor = env.app.get(FeedMonitorService);
  });
  afterAll(() => env.stop());

  it('the Day-shift alert of 3 Nov is raised once over two runs and cleared after sample 1 arrives', async () => {
    await monitor.runOnce(new Date('2026-11-03T15:01:00Z'));
    await monitor.runOnce(new Date('2026-11-03T15:02:00Z'));
    const dayKey = `feed:pla_missing:${env.connection}:Extruder1:2026-11-03:Day`;
    expect(await env.alerts('feed:pla_missing')).toContainEqual(
      expect.objectContaining({ dedupe_key: dayKey, cleared_at: null }),
    );
    expect((await env.alerts(dayKey)).length).toBe(1);
    await env.deliver(TOPIC.pla, env.fresh(1));
    await monitor.runOnce(new Date('2026-11-03T15:03:00Z'));
    expect((await env.alerts(dayKey))[0].cleared_at).not.toBeNull();
  });

  it('GET gateway-health shows the gateway, the last PLA arrival per unit and the open alerts', async () => {
    await env.deliver(TOPIC.status, contractSample(10), {
      receivedAt: '2026-11-03T12:06:01Z',
    });
    const response = await env
      .get(`connections/${env.connection}/gateway-health`)
      .expect(200);
    const body = response.body as HealthBody;
    expect(body.gateways[0]).toMatchObject({
      gatewayId: 'mrn-hdpe-pi2mqtt-gw01',
      state: 'ONLINE',
      heartbeatIntervalS: 60,
      piConnected: true,
    });
    expect(body.arrivals).toContainEqual(
      expect.objectContaining({
        messageType: 'pla_declared',
        unitCode: 'Extruder1',
        lastEventId: 'MRN-HDPE-EXT1-PLA-20261103-SHIFT-DAY',
        messages: 1,
      }),
    );
    expect(body.alerts.length).toBeGreaterThan(0);
    expect(body.alerts).not.toContainEqual(
      expect.objectContaining({
        kind: 'pla_missing',
        productionDate: '2026-11-03',
        shiftName: 'Day',
      }),
    );
    const open = await env.alerts('feed:');
    expect(body.alerts).toHaveLength(
      open.filter((alert) => alert.cleared_at === null).length,
    );
  });
});
