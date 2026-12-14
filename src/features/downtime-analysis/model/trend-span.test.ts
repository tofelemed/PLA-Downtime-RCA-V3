import { describe, expect, it } from 'vitest';
import { trendSpan } from './trend-span';

/** Owner 13 Dec 2026: a 1-year trend runs over all of the window's plant months (or production days). */
describe('trend span', () => {
  const YEAR = { from: '2025-12-13T20:30:00.000Z', to: '2026-12-13T20:30:00.000Z' };
  const PLANT = { timeZone: 'Asia/Tehran', dayStart: '06:00', gregorian: true };

  it('the plant months of the window’s first and last instant', () => {
    expect(trendSpan(YEAR, 'month', PLANT)).toEqual({ first: '2025-12', last: '2026-12' });
  });

  it('a whole-month year gives exactly its 12 months, also before the day start of the next 1st (owner 14 Dec 2026)', () => {
    expect(trendSpan({ from: '2026-01-01T02:30:00.000Z', to: '2026-12-14T08:30:00.000Z' }, 'month', PLANT)).toEqual({ first: '2026-01', last: '2026-12' });
    expect(trendSpan({ from: '2026-01-01T02:30:00.000Z', to: '2027-01-01T01:30:00.000Z' }, 'month', PLANT)).toEqual({ first: '2026-01', last: '2026-12' });
  });

  it('a day trend runs over the window’s production days', () => {
    expect(trendSpan(YEAR, 'day', PLANT)).toEqual({ first: '2025-12-13', last: '2026-12-13' });
    expect(trendSpan(YEAR, 'day', { ...PLANT, dayStart: null })).toEqual({ first: '2025-12-14', last: '2026-12-13' });
  });

  it('none for weeks and shifts, Persian months or an empty window', () => {
    expect(trendSpan(YEAR, 'week', PLANT)).toBeUndefined();
    expect(trendSpan(YEAR, 'shift', PLANT)).toBeUndefined();
    expect(trendSpan(YEAR, 'month', { ...PLANT, gregorian: false })).toBeUndefined();
    expect(trendSpan({ from: YEAR.to, to: YEAR.to }, 'month', PLANT)).toBeUndefined();
  });
});
