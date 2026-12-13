import {
  checkFutureInstants,
  GatewayTimeRules,
  gatewayTimeRulesOf,
} from './gateway-time-rules';

const RULES: GatewayTimeRules = { maxFutureSkewSeconds: 300 };

const END = [{ path: '/period_end', value: '2026-11-03T14:30:00.000Z' }];

/** The future-time rule of every message. */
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

  it('reads its limits from the app configuration', () => {
    expect(gatewayTimeRulesOf({ MQTT_MAX_FUTURE_SKEW_SECONDS: 120 })).toEqual({
      maxFutureSkewSeconds: 120,
    });
  });
});
