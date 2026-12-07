import { FeedMonitorService } from '../../src/intake/adapters/mqtt/gateway/monitoring/feed-monitor.service';
import { GATEWAY_DECLARED_FROM } from '../fixtures/cadence/hdpe-cadence';
import { contractSample, TOPIC } from '../fixtures/mqtt/gateway';
import { declaredPlant, insertCadenceRows } from './support/cadence-world';
import { GatewayWorld } from './support/gateway-world';
import { publishHdpeCalendar } from './support/hdpe-calendar';

interface HealthBody {
  gateways: Array<Record<string, unknown>>;
  arrivals: Array<Record<string, unknown>>;
  pointIssues: Array<Record<string, unknown>>;
  alerts: Array<Record<string, unknown>>;
  alertsNextCursor: string | null;
}

interface AlertPage {
  items: Array<Record<string, unknown>>;
  nextCursor: string | null;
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
  }, 600_000);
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
    // connection B (same profile, a second site) has its own alerts; the health read is connection A's
    const open = (await env.alerts('feed:')).filter(
      (alert) => alert.connection_id === env.connection,
    );
    expect(body.alerts).toHaveLength(
      open.filter((alert) => alert.cleared_at === null).length,
    );
    const raised = body.alerts.map((alert) => String(alert.raisedAt));
    expect([...raised].sort().reverse()).toEqual(raised);
    expect(body.alertsNextCursor).toBeNull();
  });

  it('GET gateway-health/alerts pages the open alerts newest raised first', async () => {
    const open = (await env.alerts('feed:')).filter(
      (a) => !a.cleared_at && a.connection_id === env.connection,
    );
    expect(open.length).toBeGreaterThan(1);
    const first = (
      await env
        .get(`connections/${env.connection}/gateway-health/alerts?limit=1`)
        .expect(200)
    ).body as AlertPage;
    expect(first.items).toHaveLength(1);
    expect(first.nextCursor).not.toBeNull();
    const rest = (
      await env
        .get(
          `connections/${env.connection}/gateway-health/alerts?limit=500&cursor=${String(first.nextCursor)}`,
        )
        .expect(200)
    ).body as AlertPage;
    expect(rest.items).toHaveLength(open.length - 1);
    expect(rest.nextCursor).toBeNull();
  });

  it('a cleared alert whose condition recurs is re-opened and notifies again', async () => {
    const [alert] = (await env.alerts('feed:pla_missing')).filter(
      (row) => row.cleared_at === null,
    );
    await env.rows(
      `UPDATE "gateway_feed_alerts" SET "cleared_at" = now() WHERE "dedupe_key" = $1`,
      [alert.dedupe_key],
    );
    await env.rows(
      `UPDATE "user_notifications" SET "resolved_at" = now(), "resolution" = 'completed'
        WHERE "dedupe_key" = $1`,
      [alert.dedupe_key],
    );
    await monitor.runOnce(new Date('2026-11-03T15:04:00Z'));
    const [reopened] = await env.alerts(alert.dedupe_key);
    expect(reopened.cleared_at).toBeNull();
    expect(reopened.raised_at.toISOString()).toBe('2026-11-03T15:04:00.000Z');
    const notifications = await env.rows<{ resolved_at: Date | null }>(
      `SELECT "resolved_at" FROM "user_notifications" WHERE "dedupe_key" = $1`,
      [alert.dedupe_key],
    );
    for (const row of notifications) expect(row.resolved_at).toBeNull();
  });

  it('a day cadence on 4 Nov raises one __day alert with no shift name and none for its shifts; sample 2 clears it (P4 4.6b)', async () => {
    await declaredPlant(env, GATEWAY_DECLARED_FROM);
    await insertCadenceRows(env, env.extruder1, [
      { fromDate: '2026-11-04', grain: 'day' },
      { fromDate: '2026-11-05', grain: 'shift' },
    ]);
    await monitor.runOnce(new Date('2026-11-05T03:01:00Z'));
    const prefix = `feed:pla_missing:${env.connection}:Extruder1:2026-11-04:`;
    const ofDate = await env.alerts(prefix);
    expect(ofDate.map((alert) => alert.dedupe_key)).toEqual([`${prefix}__day`]);
    const health = (
      await env.get(`connections/${env.connection}/gateway-health`).expect(200)
    ).body as HealthBody;
    expect(health.alerts).toContainEqual(
      expect.objectContaining({
        kind: 'pla_missing',
        productionDate: '2026-11-04',
        shiftName: null,
      }),
    );
    await env.deliver(TOPIC.pla, env.fresh(2));
    await monitor.runOnce(new Date('2026-11-05T03:02:00Z'));
    expect((await env.alerts(`${prefix}__day`))[0].cleared_at).not.toBeNull();
  });

  it('open PLA alerts older than the look-back are cleared as aged_out, their notifications resolved', async () => {
    // the 20 Nov run raises the shifts of 17-19 Nov afresh; the alerts of early November are the aged ones
    await monitor.runOnce(new Date('2026-11-20T00:00:00Z'));
    const pla = await env.rows<{
      cleared_at: Date | null;
      detail: Record<string, unknown>;
    }>(
      `SELECT "cleared_at", "detail" FROM "gateway_feed_alerts"
        WHERE "tenant_id" = $1 AND "kind" IN ('pla_missing', 'pla_unconfirmed') AND "due_at" < '2026-11-10'`,
      [env.world.tenantA],
    );
    expect(pla.length).toBeGreaterThan(0);
    for (const row of pla) expect(row.cleared_at).not.toBeNull();
    expect(pla.map((row) => row.detail.clearedReason)).toContain('aged_out');
    const open = await env.rows<{ id: string }>(
      `SELECT "id" FROM "user_notifications"
        WHERE "tenant_id" = $1 AND "kind" IN ('feed_pla_missing', 'feed_pla_unconfirmed') AND "resolved_at" IS NULL
          AND "entity_id" IN (SELECT "id" FROM "gateway_feed_alerts" WHERE "due_at" < '2026-11-10')`,
      [env.world.tenantA],
    );
    expect(open).toEqual([]);
  });
});
