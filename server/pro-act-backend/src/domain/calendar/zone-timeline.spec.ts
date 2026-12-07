import { IANAZone } from 'luxon';
import { wallInstant } from '../time/wall-instant';
import { isValidTimeZone, zoneOffsetAt } from './zone-timeline';

/**
 * P7 profiling: luxon's `IANAZone.isValidZone` builds a new `Intl.DateTimeFormat` on every call, ~7% of the
 * API's CPU under load (plant clock, wall instants). A zone known to be valid is remembered; an unknown one is
 * checked again each time (user input must not grow the memo).
 */
describe('isValidTimeZone', () => {
  afterEach(() => jest.restoreAllMocks());

  it('checks a valid zone with luxon once, then answers from memory', () => {
    const check = jest.spyOn(IANAZone, 'isValidZone');
    expect(isValidTimeZone('America/Santiago')).toBe(true);
    expect(isValidTimeZone('America/Santiago')).toBe(true);
    expect(isValidTimeZone('America/Santiago')).toBe(true);
    expect(
      check.mock.calls.filter(([zone]) => zone === 'America/Santiago'),
    ).toHaveLength(1);
  });

  it('keeps refusing an unknown zone and never remembers it', () => {
    const check = jest.spyOn(IANAZone, 'isValidZone');
    expect(isValidTimeZone('Fantasia/Castle')).toBe(false);
    expect(isValidTimeZone('Fantasia/Castle')).toBe(false);
    expect(isValidTimeZone('')).toBe(false);
    expect(
      check.mock.calls.filter(([zone]) => zone === 'Fantasia/Castle'),
    ).toHaveLength(2);
  });

  it('gives the same offsets and wall instants as before', () => {
    expect(zoneOffsetAt('Asia/Tehran', new Date('2026-11-05T00:00:00Z'))).toBe(
      210,
    );
    expect(() => zoneOffsetAt('Fantasia/Castle', new Date())).toThrow(
      RangeError,
    );
    expect(
      wallInstant('2026-11-05', '06:00', 'Asia/Tehran').toISOString(),
    ).toBe('2026-11-05T02:30:00.000Z');
    expect(() => wallInstant('2026-11-05', '06:00', 'Fantasia/Castle')).toThrow(
      'unknown IANA time zone Fantasia/Castle',
    );
  });

  it('wall instants share the remembered check', () => {
    wallInstant('2026-03-01', '06:00', 'Pacific/Chatham');
    const check = jest.spyOn(IANAZone, 'isValidZone');
    wallInstant('2026-03-02', '06:00', 'Pacific/Chatham');
    wallInstant('2026-03-03', '06:00', 'Pacific/Chatham');
    expect(check).not.toHaveBeenCalled();
  });
});
