import {
  DAY3_KEY,
  DAY_3NOV,
  DAY_SHIFT_3NOV,
  DAY_SHIFT_KEY,
  ev,
  EXCLUSION_3NOV,
  NIGHT_KEY,
  OT_MIDNIGHT_3NOV,
} from '../../../test/fixtures/cadence/hdpe-cadence';
import { declaredDayFindings } from './declared-day-review';

const SHIFTS = ['Day', 'Night'];
const SHIFT_PERIODS = [DAY_SHIFT_KEY, NIGHT_KEY];

/** P4 4.7 (I10, R2, A26): HDPE-TRAIN 3 Nov 2026, Day/Night from 06:00 Asia/Tehran. Test data only. */
describe('declaredDayFindings (P4 4.7)', () => {
  it('a shift name the calendar does not have is declared_unknown_shift', () => {
    expect(
      declaredDayFindings({
        event: ev('2026-11-03', 'Swing', DAY_SHIFT_3NOV),
        periods: SHIFT_PERIODS,
        shiftNames: SHIFTS,
      }),
    ).toEqual(['declared_unknown_shift']);
  });

  it('a day message on shift periods is a grain mismatch; the OT midnight cut on a day period is a window mismatch', () => {
    expect(
      declaredDayFindings({
        event: ev('2026-11-03', null, DAY_3NOV),
        periods: SHIFT_PERIODS,
        shiftNames: SHIFTS,
      }),
    ).toEqual(['declared_grain_mismatch']);
    expect(
      declaredDayFindings({
        event: ev('2026-11-03', null, OT_MIDNIGHT_3NOV),
        periods: [DAY3_KEY],
        shiftNames: SHIFTS,
      }),
    ).toEqual(['declared_date_window_mismatch']);
  });

  it('a shift message on a day period is a grain mismatch (account it per shift)', () => {
    expect(
      declaredDayFindings({
        event: ev('2026-11-03', 'Day', DAY_SHIFT_3NOV),
        periods: [DAY3_KEY],
        shiftNames: SHIFTS,
      }),
    ).toEqual(['declared_grain_mismatch']);
  });

  it('an odd window without a shift under shift cadence is a window mismatch, never a grain mismatch (A26)', () => {
    expect(
      declaredDayFindings({
        event: ev('2026-11-03', null, EXCLUSION_3NOV),
        periods: SHIFT_PERIODS,
        shiftNames: SHIFTS,
      }),
    ).toEqual(['declared_date_window_mismatch']);
  });

  it('a matched event on its own window has no finding', () => {
    expect(
      declaredDayFindings({
        event: ev('2026-11-03', 'Day', DAY_SHIFT_3NOV),
        periods: SHIFT_PERIODS,
        shiftNames: SHIFTS,
      }),
    ).toEqual([]);
    expect(
      declaredDayFindings({
        event: ev('2026-11-03', null, DAY_3NOV),
        periods: [DAY3_KEY],
        shiftNames: SHIFTS,
      }),
    ).toEqual([]);
  });

  it('a date without periods yet gives no grain or window finding (A25)', () => {
    expect(
      declaredDayFindings({
        event: ev('2026-11-03', null, DAY_3NOV),
        periods: [],
        shiftNames: SHIFTS,
      }),
    ).toEqual([]);
  });
});
