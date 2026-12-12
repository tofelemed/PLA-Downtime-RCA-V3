import { contractSample } from '../../../../../../test/fixtures/mqtt/gateway';
import { GATEWAY_SCHEMAS } from './gateway-schemas';
import { instantPointersOf, instantViolations } from './gateway-instants';
import { isInstant } from '../../../../../domain/time/instant';

describe('real instants of contract 1.0 (P3 3.3a fix 1; Phase 1 isInstant since the P3 merge)', () => {
  it.each([
    '2026-11-03T02:30:00Z',
    '2026-11-03T06:00:00+03:30',
    '2026-11-03T06:00:00.123-05:00',
    '2028-02-29T00:00:00Z',
    '2026-11-03T06:00:00+14:00',
    '2026-11-03T06:00:00-12:00',
    '2026-12-31T23:59:59.999Z',
  ])('accepts %s', (value) => expect(isInstant(value)).toBe(true));

  it.each([
    '2026-11-03T12:05:60Z',
    '2026-11-03T23:59:60Z',
    '2026-11-03T25:30:00Z',
    '2026-11-03T24:00:00Z',
    '2026-11-03T06:60:00Z',
    '2026-13-03T12:06:00Z',
    '2026-00-03T12:06:00Z',
    '2026-11-00T12:06:00Z',
    '2026-11-31T12:06:00Z',
    '2026-02-29T00:00:00Z',
    '2026-11-03T12:06:00+25:00',
    '2026-11-03T12:06:00+03:60',
    '2026-11-03T12:06:00',
    '2026-11-03T12:06Z',
    '2026-11-03T12:06:00+0330',
  ])('refuses %s', (value) => expect(isInstant(value)).toBe(false));

  it.each([undefined, null, 1_793_707_503_000])(
    'refuses the non-string %p',
    (value) => expect(isInstant(value)).toBe(false),
  );

  it('finds every instant field of the measurement schema (no second list)', () => {
    expect(
      instantPointersOf(GATEWAY_SCHEMAS.measurement).map((p) => p.join('/')),
    ).toEqual(['published_at', 'samples/*/timestamp']);
  });

  // samples 8 and 9 are the measurement samples; 1–7 are flat messages, read by their own parsers
  it.each([8, 9])('sample %d has only real instants', (n) => {
    expect(instantViolations(contractSample(n))).toEqual([]);
  });

  it('names each nonexistent instant by its JSON path', () => {
    const batch = contractSample(9);
    const samples = batch.samples as Array<Record<string, unknown>>;
    samples[0].timestamp = '2026-11-04T08:12:60Z';
    samples[2].timestamp = '2026-11-31T08:13:00Z';
    expect(instantViolations(batch)).toEqual([
      {
        path: '/samples/0/timestamp',
        message:
          '2026-11-04T08:12:60Z is not a real instant (no such date, time or offset)',
      },
      {
        path: '/samples/2/timestamp',
        message:
          '2026-11-31T08:13:00Z is not a real instant (no such date, time or offset)',
      },
    ]);
  });
});
