import { contractSample } from '../../../../../test/fixtures/mqtt/gateway';
import {
  checkFutureInstants,
  checkPublishedAge,
  GatewayTimeRules,
  gatewayTimeRulesOf,
} from './gateway-time-rules';

const RULES: GatewayTimeRules = {
  maxFutureSkewSeconds: 300,
  maxPublishedAgeDays: 30,
};

const END = [{ path: '/period_end', value: '2026-11-03T14:30:00.000Z' }];

/** The future-time rule of every message, and the published-age rule a contract 1.0 measurement keeps. */
describe('gateway time rules', () => {
  it('300 s ahead is accepted, 301 s is FUTURE_TIMESTAMP naming the field', () => {
    expect(
      checkFutureInstants(END, new Date('2026-11-03T14:25:00Z'), RULES),
    ).toEqual({ ok: true });
    expect(
      checkFutureInstants(END, new Date('2026-11-03T14:24:59Z'), RULES),
    ).toMatchObject({
      ok: false,
      code: 'FUTURE_TIMESTAMP',
      path: '/period_end',
    });
  });

  it('an old instant is never refused for its age', () => {
    expect(
      checkFutureInstants(END, new Date('2028-01-01T00:00:00Z'), RULES),
    ).toEqual({ ok: true });
  });

  it('a measurement published 31 days ago is stale; 30 days is still accepted', () => {
    const batch = contractSample(8);
    const published = Date.parse(batch.published_at as string);
    const days = (n: number) => new Date(published + n * 86_400_000);
    expect(checkPublishedAge(batch, days(30), RULES)).toEqual({ ok: true });
    expect(checkPublishedAge(batch, days(31), RULES)).toMatchObject({
      code: 'STALE_TIMESTAMP',
      path: '/published_at',
    });
  });

  it('reads its limits from the app configuration', () => {
    expect(
      gatewayTimeRulesOf({
        MQTT_MAX_FUTURE_SKEW_SECONDS: 120,
        MQTT_MAX_PUBLISHED_AGE_DAYS: 7,
      }),
    ).toEqual({ maxFutureSkewSeconds: 120, maxPublishedAgeDays: 7 });
  });
});
