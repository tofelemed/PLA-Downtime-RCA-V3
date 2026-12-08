import { randomUUID } from 'crypto';
import { countRows } from './support/intake-fixtures';
import {
  MqttSubscriberWorld,
  recentIso,
  stopEventId,
  stopKey,
  waitFor,
} from './support/mqtt-subscriber-world';

const COUNTER_POINT = 'MRN.HDPE.EXT1.FQ1001.TOT';
const UNBOUND_POINT = 'MRN.HDPE.EXT1.FQ9999.TOT';
const GATEWAY_ID = 'mrn-hdpe-pi2mqtt-gw01';

/**
 * Plan 1.8 WP3 step 3 (a): a gateway connection + subscribe job → contract 1.0 messages on the Compose broker →
 * raw observations, production events (create / close / retract), measurement samples, gateway status; and the v2
 * read surface of the subscription job. Rewritten on the gateway contract in P8 8.1c.
 */
describe('MQTT subscriber host end to end (plan 1.8 step 3)', () => {
  const w = new MqttSubscriberWorld();
  let events: string;
  let signalId: string;
  let reasonCode: string;
  const eventOf = (objectId: string) =>
    w.rows<{
      id: string;
      unit_id: string;
      end_time: Date | null;
      reason_code_id: string | null;
      source: string;
      physical_state: string;
    }>(
      `SELECT id, unit_id, end_time, reason_code_id, source, physical_state FROM production_events WHERE event_id = $1`,
      [objectId],
    );
  const publishStop = (input: Parameters<typeof w.stopMessage>[0]) =>
    w.publish(w.topic('downtime'), w.stopMessage(input));

  beforeAll(async () => {
    await w.start();
    const [reason] = await w.rows<{ code: string }>(
      `SELECT code FROM reason_codes WHERE id = $1`,
      [w.world.reasonR1],
    );
    reasonCode = reason.code;
    events = await w.createConnection('Line 1 gateway', w.gatewayConfig());
    signalId = await w.registerSignal(events, COUNTER_POINT, w.world.unitA1);
  });

  afterAll(async () => {
    await w.stop();
  });

  it('creates one running subscribe job per active connection, never due, and connects with the derived client id', async () => {
    const job = await w.startSubscription(events);
    expect(job).toMatchObject({ state: 'running', next_run_at: null });
    expect(job.lease_owner).toMatch(/:\d+:[0-9a-f]{8}$/);
    expect(job.health).toMatchObject({
      connected: true,
      sessionPresent: false,
      effectiveClientId: `proact-${events}`,
      configVersion: 1,
      subscribedTopics: [`${w.prefix}/#`],
      parkedReason: null,
      counters: { received: 0, accepted: 0 },
    });
    const transitions = await w.rows<{ action: string; runner: string }>(
      `SELECT action, runner FROM ingestion_job_transitions WHERE job_id = $1 ORDER BY created_at`,
      [job.id],
    );
    expect(transitions.map((row) => row.action)).toEqual(['create', 'start']);
  });

  it('OPEN → created; CLOSED revision → closed; CANCELLED → retracted (one event, source MQTT)', async () => {
    const eventId = stopEventId();
    const objectId = stopKey(eventId);
    const start = recentIso(30);
    await publishStop({ eventId, revision: 1, start, reasonCode });
    await waitFor(
      async () => (await w.rawOutcomes(objectId)).length === 1,
      'the open stop to be retained',
    );
    await w.relay();
    const [created] = await eventOf(objectId);
    expect(created).toMatchObject({
      unit_id: w.world.unitA1,
      end_time: null,
      reason_code_id: w.world.reasonR1,
      source: 'MQTT',
    });

    const end = recentIso(10);
    await publishStop({ eventId, revision: 2, start, end, reasonCode });
    await waitFor(
      async () => (await w.rawOutcomes(objectId)).length === 2,
      'the closing revision to be retained',
    );
    await w.relay();
    const [closed] = await eventOf(objectId);
    expect(closed.id).toBe(created.id);
    expect(closed.end_time?.toISOString()).toBe(end);

    await publishStop({
      eventId,
      revision: 3,
      start,
      end,
      reasonCode,
      status: 'CANCELLED',
    });
    await waitFor(
      async () => (await w.rawOutcomes(objectId)).length === 3,
      'the cancellation to be retained',
    );
    await w.relay();
    expect(await w.rawOutcomes(objectId)).toEqual([
      'accepted',
      'revision',
      'revision',
    ]);
    const [retracted] = await eventOf(objectId);
    expect(retracted).toMatchObject({
      id: created.id,
      physical_state: 'retracted',
    });
    expect(
      await countRows(
        w.harness.dataSource,
        'production_events',
        'event_id = $1',
        [objectId],
      ),
    ).toBe(1);
  });

  it('quarantines an unknown unit as unknown_unit and keeps a stop with an unknown reason uncoded (linked unknown_code)', async () => {
    const lost = stopEventId();
    await publishStop({
      eventId: lost,
      revision: 1,
      start: recentIso(25),
      unitCode: 'PRESS9',
    });
    const uncoded = stopEventId();
    await publishStop({
      eventId: uncoded,
      revision: 1,
      start: recentIso(24),
      reasonCode: 'NOT-A-CODE',
    });
    await waitFor(
      async () => (await w.rawOutcomes(stopKey(uncoded))).length === 1,
      'both stops to be retained',
    );
    await w.relay();
    expect(await eventOf(stopKey(lost))).toEqual([]);
    const [created] = await eventOf(stopKey(uncoded));
    expect(created).toMatchObject({ reason_code_id: null, source: 'MQTT' });
    const exceptions = await w.openExceptions(events);
    expect(exceptions).toEqual([
      expect.objectContaining({
        error_code: 'unknown_unit',
        source_object_id: stopKey(lost),
      }),
      expect.objectContaining({
        error_code: 'unknown_code',
        source_object_id: stopKey(uncoded),
      }),
    ]);
    expect(exceptions[1].detail).toMatchObject({ delivered: 'NOT-A-CODE' });
  });

  it('stores a sample of a bound point and lists an unbound point as unmapped', async () => {
    const sample = (point: string) => ({
      point,
      value: 182734.62,
      uom: 't',
      timestamp: recentIso(1),
      quality: { good: true },
    });
    const accepted = w.health(events)?.counters.accepted ?? 0;
    await w.publish(w.topic(`measurement/${w.unitCode}`), {
      schema_version: '1.0',
      message_type: 'measurement',
      event_id: `MRN-HDPE-EXT1-MEAS-${randomUUID().slice(0, 8).toUpperCase()}`,
      event_revision: 1,
      published_at: new Date().toISOString(),
      unit_code: w.unitCode,
      samples: [sample(COUNTER_POINT), sample(UNBOUND_POINT)],
    });
    await waitFor(
      () => w.health(events)?.counters.accepted === accepted + 1,
      'the batch to be retained',
    );
    await w.relay();
    expect(
      await countRows(
        w.harness.dataSource,
        'measurement_samples',
        'signal_id = $1',
        [signalId],
      ),
    ).toBe(1);
    expect(
      await w.rows(
        `SELECT point, issue FROM gateway_point_issues WHERE connection_id = $1 AND resolved_at IS NULL`,
        [events],
      ),
    ).toEqual([{ point: UNBOUND_POINT, issue: 'unmapped' }]);
  });

  it('a heartbeat and the Last Will update the gateway status and are never a stop', async () => {
    const topic = w.topic('status');
    // a status message is stored under its gateway (`status:<gateway_id>`), not under its topic
    const statusRef = `status:${GATEWAY_ID}`;
    const before = await countRows(w.harness.dataSource, 'production_events');
    const status = { schema_version: '1.0', message_type: 'gateway_status' };
    const boot = { gateway_id: GATEWAY_ID, boot_id: '20261101T043512Z' };
    await w.publish(
      topic,
      {
        ...status,
        ...boot,
        state: 'ONLINE',
        published_at: recentIso(2),
        heartbeat_interval_s: 60,
        pi_connected: true,
        buffered_messages: 0,
      },
      { retain: true },
    );
    await waitFor(
      async () => (await w.rawOutcomes(statusRef)).length === 1,
      'ONLINE',
    );
    await w.relay();
    const stateOf = async () =>
      (
        await w.rows<{ state: string }>(
          `SELECT state FROM gateway_status WHERE connection_id = $1 AND gateway_id = $2`,
          [events, GATEWAY_ID],
        )
      ).map((row) => row.state);
    expect(await stateOf()).toEqual(['ONLINE']);
    await w.publish(
      topic,
      {
        ...status,
        ...boot,
        state: 'OFFLINE',
        published_at: recentIso(60),
        heartbeat_interval_s: 60,
      },
      { retain: true },
    );
    await waitFor(
      async () => (await w.rawOutcomes(statusRef)).length === 2,
      'OFFLINE',
    );
    await w.relay();
    expect(await stateOf()).toEqual(['OFFLINE']);
    expect(w.health(events)?.connected).toBe(true);
    expect(await countRows(w.harness.dataSource, 'production_events')).toBe(
      before,
    );
  });

  it('GET /v2/ingestion-jobs/:id exposes the live health; the job commands work on subscribe jobs', async () => {
    // the lease heartbeat persists the latest observation time (last_observation_at)
    await w.host.heartbeat();
    const job = await w.job(events);
    const read = await w.get(`ingestion-jobs/${job.id}`).expect(200);
    expect(read.body).toMatchObject({
      state: 'running',
      nextRunAt: null,
      scope: { mode: 'subscribe', profile: 'gateway' },
      health: {
        connected: true,
        effectiveClientId: `proact-${events}`,
      },
    });
    const view = read.body as {
      lastObservationAt: string | null;
      health: { counters: { received: number } };
    };
    expect(typeof view.health.counters.received).toBe('number');
    expect(view.lastObservationAt).not.toBeNull();
    const paused = await w.post(`ingestion-jobs/${job.id}/pause`).expect(200);
    expect(paused.body).toMatchObject({ state: 'paused' });
    await w.host.reconcile();
    expect(w.health(events)?.connected).toBe(false);
    expect((await w.job(events)).lease_owner).toBeNull();
    await w.post(`ingestion-jobs/${job.id}/resume`).expect(200);
    await w.startSubscription(events);
    expect(w.health(events)?.connected).toBe(true);
  });
});
