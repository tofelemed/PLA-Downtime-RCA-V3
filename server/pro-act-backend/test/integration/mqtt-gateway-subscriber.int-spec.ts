import { randomUUID } from 'crypto';
import { MqttAdapter } from '../../src/intake/adapters/mqtt/mqtt.adapter';
import {
  contractSample,
  HDPE_GATEWAY_PROFILE,
  withPublishedAt,
} from '../fixtures/mqtt/gateway';
import {
  BROKER_URL,
  MqttSubscriberWorld,
  sleep,
  waitFor,
} from './support/mqtt-subscriber-world';

/**
 * P3 3.3a fix round 1, on the throwaway broker with `LEGACY_INTAKE_ENABLED` at its default (off): a gateway
 * connection waits for the plant time zone without revealing its secret, starts on the first sweep after the zone is
 * set, and a message whose instant does not exist is quarantined and acknowledged (no reconnect, no redelivery loop).
 * The prefix carries a per-run site, so no other connection or earlier run shares its topics.
 */
describe('MQTT gateway subscription (P3 3.3a)', () => {
  const w = new MqttSubscriberWorld();
  const prefix = `proact/s${randomUUID().slice(0, 8)}/hdpe`;
  let connection: string;

  beforeAll(() => w.start());

  afterAll(async () => {
    await w.stop();
  });

  const counters = () => w.health(connection)?.counters;

  it('waits for the plant time zone without revealing its secret, then starts on the next sweep', async () => {
    // the event world's plants have a zone since P1 1.4 (UTC); this case starts from a plant without one
    await w.rows(`UPDATE tenants SET timezone = NULL WHERE id = $1`, [
      w.world.tenantA,
    ]);
    const prepare = jest.spyOn(w.app.get(MqttAdapter), 'prepare');
    connection = await w.createConnection('HDPE gateway', {
      mqtt: {
        brokerUrl: BROKER_URL,
        username: 'lab',
      },
      payloadProfile: { ...HDPE_GATEWAY_PROFILE, topicPrefix: prefix },
    });
    await w.host.reconcile();
    await w.host.heartbeat();
    expect(w.health(connection)).toMatchObject({
      connected: false,
      connectionError: 'plant time zone missing',
    });
    expect((await w.job(connection)).health).toMatchObject({
      connectionError: 'plant time zone missing',
    });
    expect(prepare).not.toHaveBeenCalled();
    await w.rows(`UPDATE tenants SET timezone = 'Asia/Tehran' WHERE id = $1`, [
      w.world.tenantA,
    ]);
    await w.startSubscription(connection);
    expect(prepare).toHaveBeenCalledTimes(1);
    expect(w.health(connection)?.subscribedTopics).toEqual([`${prefix}/#`]);
    prepare.mockRestore();
  });

  it('a message with an instant that does not exist is quarantined and acknowledged; the next one flows', async () => {
    const reconnects = w.health(connection)?.reconnects;
    await w.publish(`${prefix}/downtime`, {
      ...contractSample(4),
      start_time: '2026-11-03T12:05:60Z',
    });
    await waitFor(
      () => (counters()?.quarantined ?? 0) >= 1,
      'the message with second 60 quarantined',
    );
    await w.publish(
      `${prefix}/downtime`,
      withPublishedAt(contractSample(4), new Date()),
    );
    await waitFor(
      () => (counters()?.accepted ?? 0) >= 1,
      'the next message accepted',
    );
    await sleep(1_500);
    expect(w.health(connection)).toMatchObject({
      connected: true,
      reconnects,
      persistFailed: null,
      counters: { received: 2, quarantined: 1, accepted: 1 },
    });
    const [exception, ...others] = await w.openExceptions(connection);
    expect(others).toEqual([]);
    expect(exception).toMatchObject({
      error_code: 'schema_invalid',
      source_object_id: `${prefix}/downtime`,
      occurrences: 1,
    });
    expect(String(exception.detail.reason)).toContain(
      '/start_time 2026-11-03T12:05:60Z is not a real instant',
    );
  });
});
