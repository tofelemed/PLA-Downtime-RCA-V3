import { contractSample } from '../../../../../test/fixtures/mqtt/gateway';
import { GatewayMessageTypeName } from './message-types/message-type';
import { isOperationalDate } from '../../../../domain/time/instant';
import { checkGatewaySemantics } from './gateway-semantics';

/** The meaning checks of 06 §4.1 that a schema cannot express; each refusal is `SCHEMA_INVALID` naming its path. */
describe('checkGatewaySemantics', () => {
  // samples 10 and 11 are gateway_status, a topic the intake no longer reads
  it.each(Array.from({ length: 9 }, (_, i) => i + 1))(
    'contract sample %d passes',
    (n) => {
      const sample = contractSample(n);
      const type = sample.message_type as GatewayMessageTypeName;
      expect(checkGatewaySemantics(type, sample, 'Asia/Tehran')).toBeNull();
    },
  );

  it('a Night-shift stop at 00:15 Tehran on 4 Nov keeps production_date 2026-11-03 (review focus 2)', () => {
    expect(
      checkGatewaySemantics(
        'downtime_stop',
        {
          ...contractSample(4),
          start_time: '2026-11-03T20:45:00Z',
          production_date: '2026-11-03',
        },
        'Asia/Tehran',
      ),
    ).toBeNull();
  });

  it.each([
    [
      'production_date two days off',
      'pla_declared',
      1,
      { production_date: '2026-11-05' },
      '/production_date',
    ],
    [
      'a date that does not exist',
      'pla_declared',
      1,
      { production_date: '2026-11-31' },
      '/production_date',
    ],
    [
      'a 30 February',
      'downtime_stop',
      4,
      { production_date: '2026-02-30' },
      '/production_date',
    ],
    [
      'end before start',
      'downtime_stop',
      5,
      { end_time: '2026-11-03T12:05:03Z' },
      '/end_time',
    ],
    [
      'a window that ends where it starts',
      'pla_declared',
      1,
      { period_end: '2026-11-03T02:30:00Z' },
      '/period_end',
    ],
    [
      'negative planned',
      'pla_declared',
      1,
      { planned: { value: -1, uom: 't' } },
      '/planned/value',
    ],
    [
      'negative actual_good',
      'pla_declared',
      1,
      { actual_good: { value: -0.1, uom: 't' } },
      '/actual_good/value',
    ],
    [
      'units differ',
      'pla_declared',
      1,
      { actual_good: { value: 321.4, uom: 'kg' } },
      '/actual_good/uom',
    ],
    [
      'shortfall in another unit',
      'pla_declared',
      1,
      { shortfall: { value: 14.6, uom: 'kg' } },
      '/shortfall/uom',
    ],
    [
      'a forecast window',
      'pla_declared',
      1,
      { published_at: '2026-11-03T14:20:00Z' },
      '/period_end',
    ],
  ] as const)('%s → %s', (_label, type, n, change, path) => {
    expect(
      checkGatewaySemantics(
        type,
        { ...contractSample(n), ...change },
        'Asia/Tehran',
      ),
    ).toMatchObject({ path });
  });

  it('a negative shortfall is allowed (output above plan)', () => {
    expect(
      checkGatewaySemantics(
        'pla_declared',
        { ...contractSample(1), shortfall: { value: -2, uom: 't' } },
        'Asia/Tehran',
      ),
    ).toBeNull();
  });

  it('an open stop (end_time null) has no end to check', () => {
    expect(
      checkGatewaySemantics('downtime_stop', contractSample(7), 'Asia/Tehran'),
    ).toBeNull();
  });

  it('the detail names the values', () => {
    const problem = checkGatewaySemantics(
      'pla_declared',
      { ...contractSample(1), production_date: '2026-11-31' },
      'Asia/Tehran',
    );
    expect(problem?.detail).toContain('2026-11-31');
  });
});

describe('production_date rule: Phase 1 isOperationalDate (swapped in at the P3 merge)', () => {
  it.each([
    ['2026-11-30', true],
    ['2026-11-31', false],
    ['2028-02-29', true],
    ['2026-02-29', false],
    ['2026-13-01', false],
    ['2026-1-01', false],
  ])('%s → %p', (value, expected) => {
    expect(isOperationalDate(value)).toBe(expected);
  });
});

describe('one unit per PLA balance, compared one way (5.4)', () => {
  it('a unit that differs only in case or spaces is the same unit', () => {
    expect(
      checkGatewaySemantics(
        'pla_declared',
        {
          ...contractSample(1),
          actual_good: { value: 321.4, uom: 'T' },
          shortfall: { value: 14.6, uom: ' t ' },
        },
        'Asia/Tehran',
      ),
    ).toBeNull();
  });
});
