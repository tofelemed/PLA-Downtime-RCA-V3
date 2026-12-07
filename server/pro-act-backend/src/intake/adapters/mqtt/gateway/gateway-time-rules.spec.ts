import { contractSample } from '../../../../../test/fixtures/mqtt/gateway';
import {
  checkGatewayTimes,
  GatewayTimeRules,
  gatewayTimeRulesOf,
} from './gateway-time-rules';

const RULES: GatewayTimeRules = {
  maxFutureSkewSeconds: 300,
  maxPublishedAgeDays: 30,
  maxPastDays: 400,
  sampleStaleDays: 7,
};

/** The time rules of every gateway message type (06 §4.1, §4.4, P3-4), sample 1 published 2026-11-03T14:42:10Z. */
describe('checkGatewayTimes', () => {
  it('300 s ahead is accepted, 301 s is future_timestamp on /published_at (review focus 5)', () => {
    expect(
      checkGatewayTimes(
        'pla_declared',
        contractSample(1),
        new Date('2026-11-03T14:37:10Z'),
        RULES,
      ),
    ).toEqual({ ok: true });
    expect(
      checkGatewayTimes(
        'pla_declared',
        contractSample(1),
        new Date('2026-11-03T14:37:09Z'),
        RULES,
      ),
    ).toMatchObject({
      ok: false,
      code: 'FUTURE_TIMESTAMP',
      path: '/published_at',
    });
  });

  it('published_at 31 days old is stale for PLA, not for a status message', () => {
    expect(
      checkGatewayTimes(
        'pla_declared',
        contractSample(1),
        new Date('2026-12-04T14:42:11Z'),
        RULES,
      ),
    ).toMatchObject({ code: 'STALE_TIMESTAMP', path: '/published_at' });
    expect(
      checkGatewayTimes(
        'gateway_status',
        contractSample(11),
        new Date('2026-12-04T14:42:11Z'),
        RULES,
      ),
    ).toEqual({ ok: true });
  });

  it('published_at exactly 30 days old is still accepted', () => {
    expect(
      checkGatewayTimes(
        'pla_declared',
        contractSample(1),
        new Date('2026-12-03T14:42:10Z'),
        RULES,
      ),
    ).toEqual({ ok: true });
  });

  it('a stop start 401 days old is stale; a correction of a 40-day-old stop published now is not', () => {
    const now = new Date('2026-12-03T00:00:01Z');
    const late = (start: string) => ({
      ...contractSample(6),
      start_time: start,
      published_at: '2026-12-03T00:00:00Z',
    });
    expect(
      checkGatewayTimes(
        'downtime_stop',
        late('2025-10-28T12:05:03Z'),
        now,
        RULES,
      ),
    ).toMatchObject({ code: 'STALE_TIMESTAMP', path: '/start_time' });
    expect(
      checkGatewayTimes(
        'downtime_stop',
        late('2026-10-24T12:05:03Z'),
        now,
        RULES,
      ),
    ).toEqual({ ok: true });
  });

  it('a PLA window that starts more than 400 days back is stale on /period_start', () => {
    const old = {
      ...contractSample(1),
      period_start: '2025-09-30T02:30:00Z',
      published_at: '2026-11-05T00:00:00Z',
    };
    expect(
      checkGatewayTimes(
        'pla_declared',
        old,
        new Date('2026-11-05T00:00:01Z'),
        RULES,
      ),
    ).toMatchObject({ code: 'STALE_TIMESTAMP', path: '/period_start' });
  });

  it('an old sample timestamp is not refused (06 §4.4: the sample is flagged stale instead)', () => {
    const batch = contractSample(8);
    (batch.samples as Array<Record<string, unknown>>)[0].timestamp =
      '2025-10-01T00:00:00Z';
    expect(
      checkGatewayTimes(
        'measurement',
        batch,
        new Date('2026-11-03T12:06:03Z'),
        RULES,
      ),
    ).toEqual({ ok: true });
  });

  it('a sample timestamp ahead of the skew is future_timestamp on its path', () => {
    const batch = contractSample(8);
    (batch.samples as Array<Record<string, unknown>>)[2].timestamp =
      '2026-11-03T12:16:04Z';
    expect(
      checkGatewayTimes(
        'measurement',
        batch,
        new Date('2026-11-03T12:06:03Z'),
        RULES,
      ),
    ).toMatchObject({
      ok: false,
      code: 'FUTURE_TIMESTAMP',
      path: '/samples/2/timestamp',
    });
  });

  it('an end time in the future is future_timestamp too (every instant)', () => {
    expect(
      checkGatewayTimes(
        'downtime_stop',
        { ...contractSample(5), end_time: '2026-11-03T12:40:00Z' },
        new Date('2026-11-03T12:32:21Z'),
        RULES,
      ),
    ).toMatchObject({ code: 'FUTURE_TIMESTAMP', path: '/end_time' });
  });

  it('the detail names the limit', () => {
    const result = checkGatewayTimes(
      'pla_declared',
      contractSample(1),
      new Date('2026-12-04T14:42:11Z'),
      RULES,
    );
    expect(result.ok ? '' : result.detail).toContain('30 days');
  });
});

describe('gatewayTimeRulesOf', () => {
  it('reads the four limits from the configuration', () => {
    const config = {
      MQTT_MAX_FUTURE_SKEW_SECONDS: 120,
      MQTT_MAX_PUBLISHED_AGE_DAYS: 14,
      MQTT_MAX_PAST_DAYS: 200,
      MQTT_SAMPLE_STALE_DAYS: 3,
    };
    expect(gatewayTimeRulesOf(config)).toEqual({
      maxFutureSkewSeconds: 120,
      maxPublishedAgeDays: 14,
      maxPastDays: 200,
      sampleStaleDays: 3,
    });
  });
});
