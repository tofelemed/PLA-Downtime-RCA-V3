import { INSTANT_PATTERN, isInstant, isOperationalDate } from './instant';

describe('isInstant (RFC 3339 with seconds and an offset, owner #8, R4)', () => {
  it.each([
    '2026-11-03T02:30:00Z',
    '2026-11-03T06:00:00+03:30',
    '2026-11-03T06:00:00.123-05:00',
    '2026-11-03T02:30:00.000Z',
    '2028-02-29T00:00:00Z',
    '2026-11-03T06:00:00+14:00',
    '2026-11-03T06:00:00-12:00',
  ])('accepts %s', (v) => expect(isInstant(v)).toBe(true));

  it.each([
    '2026-11-03T06:00:00',
    '2026-11-03T06:00Z',
    '2026-11-03 06:00:00Z',
    '2026-02-30T00:00:00Z',
    '2026-02-29T00:00:00Z',
    '2026-11-03T06:00:00+0330',
    '2026-11-03',
    '2026-11-03T24:00:00Z',
    '2026-11-03T06:60:00Z',
    '2026-11-03T06:00:60Z',
    '2026-11-03T06:00:00+24:00',
    '2026-11-03T06:00:00+03:60',
  ])('refuses %s', (v) => expect(isInstant(v)).toBe(false));

  it.each([
    undefined,
    null,
    1_793_000_000_000,
    new Date('2026-11-03T02:30:00Z'),
  ])('refuses the non-string %p', (v) => expect(isInstant(v)).toBe(false));

  it('the pattern alone admits only the wire shape (seconds and an offset are mandatory)', () => {
    expect(INSTANT_PATTERN.test('2026-11-03T06:00:00.123456789Z')).toBe(true);
    expect(INSTANT_PATTERN.test('2026-11-03T06:00+03:30')).toBe(false);
  });
});

describe('isOperationalDate (a real Gregorian YYYY-MM-DD date)', () => {
  it.each([
    ['2026-11-03', true],
    ['2026-02-30', false],
    ['1405-08-12', true],
    ['2026-11-3', false],
    ['2026-11-03T00:00:00Z', false],
  ])('date %s → %s', (v, ok) => expect(isOperationalDate(v)).toBe(ok));

  it('refuses a non-string', () => {
    expect(isOperationalDate(20261103)).toBe(false);
    expect(isOperationalDate(null)).toBe(false);
  });
});
