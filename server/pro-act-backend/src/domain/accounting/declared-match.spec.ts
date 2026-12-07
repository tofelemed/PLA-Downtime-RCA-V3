import {
  DAY3_KEY,
  DAY_3NOV,
  DAY_SHIFT_3NOV,
  DAY_SHIFT_KEY,
  ev,
  EXCLUSION_3NOV,
  NIGHT_KEY,
  NIGHT_SHIFT_3NOV,
  OT_MIDNIGHT_3NOV,
  SHIFT_WINDOWS_3NOV,
} from '../../../test/fixtures/cadence/hdpe-cadence';
import {
  declaredMatch,
  DeclaredPeriodKey,
  isPeriodUnion,
} from './declared-match';

const windowsOf = (p: DeclaredPeriodKey) =>
  p.grain === 'day' ? [p.window] : SHIFT_WINDOWS_3NOV;

/** P4 4.6 (I10): HDPE-TRAIN 3 Nov 2026 (Day 06:00–18:00, Night 18:00–06:00 Asia/Tehran). Test data only. */
describe('declaredMatch (I10)', () => {
  it.each([
    [
      'sample 1 on its shift',
      ev('2026-11-03', 'Day', DAY_SHIFT_3NOV),
      DAY_SHIFT_KEY,
      'match',
    ],
    [
      'Night of 3 Nov after midnight (review focus 5)',
      ev('2026-11-03', 'Night', NIGHT_SHIFT_3NOV),
      NIGHT_KEY,
      'match',
    ],
    [
      'Night of 4 Nov is another day',
      ev('2026-11-04', 'Night', NIGHT_SHIFT_3NOV),
      NIGHT_KEY,
      'other',
    ],
    [
      'OT midnight day cut on a day period (I10)',
      ev('2026-11-03', null, OT_MIDNIGHT_3NOV),
      DAY3_KEY,
      'match',
    ],
    [
      'day message on a shift period (R2)',
      ev('2026-11-03', null, DAY_3NOV),
      DAY_SHIFT_KEY,
      'grain_mismatch',
    ],
    [
      'shift message on a day period (R2 reverse)',
      ev('2026-11-03', 'Day', DAY_SHIFT_3NOV),
      DAY3_KEY,
      'grain_mismatch',
    ],
    [
      'the other shift',
      ev('2026-11-03', 'Night', NIGHT_SHIFT_3NOV),
      DAY_SHIFT_KEY,
      'other',
    ],
    [
      'one 24 h shift, whole-day message',
      ev('2026-11-03', null, DAY_3NOV),
      { ...DAY3_KEY, grain: 'shift' as const, shiftName: 'D' },
      'match',
    ],
    [
      'an odd 4 h window without a shift on a shift period (A26)',
      ev('2026-11-03', null, EXCLUSION_3NOV),
      DAY_SHIFT_KEY,
      'other',
    ],
  ])('%s → %s', (_label, event, period, expected) => {
    expect(declaredMatch(event, period, windowsOf(period))).toBe(expected);
  });

  it('a period union starts at a period start and ends at the same or a later period end', () => {
    expect(
      isPeriodUnion(ev('2026-11-03', null, DAY_3NOV), SHIFT_WINDOWS_3NOV),
    ).toBe(true);
    expect(
      isPeriodUnion(
        ev('2026-11-03', null, NIGHT_SHIFT_3NOV),
        SHIFT_WINDOWS_3NOV,
      ),
    ).toBe(true);
    expect(
      isPeriodUnion(
        ev('2026-11-03', null, OT_MIDNIGHT_3NOV),
        SHIFT_WINDOWS_3NOV,
      ),
    ).toBe(false);
  });
});
