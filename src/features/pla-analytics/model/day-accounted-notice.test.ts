import { describe, expect, it } from 'vitest';
import { dayAccountedNotice } from './day-accounted-notice';

const day = (localDate: string, unitId = 'u1') => ({ unitId, localDate, periodId: `p-${localDate}`, planId: null });

describe('dayAccountedNotice (owner 13 Dec 2026, round 3)', () => {
  it('one compact line of dates, each once and in order; none without days', () => {
    expect(dayAccountedNotice([day('2026-11-04'), day('2026-10-28'), day('2026-10-28', 'u2')], {})).toBe('Daily totals only: 28 Oct, 4 Nov');
    expect(dayAccountedNotice([], {})).toBeNull();
  });

  it('the year when the dates span years; more than eight dates are counted', () => {
    expect(dayAccountedNotice([day('2026-12-31'), day('2027-01-01')], {})).toBe('Daily totals only: 31 Dec 2026, 1 Jan 2027');
    const many = Array.from({ length: 10 }, (_, index) => day(`2026-11-${String(index + 1).padStart(2, '0')}`));
    expect(dayAccountedNotice(many, {})).toBe('Daily totals only: 1 Nov, 2 Nov, 3 Nov, 4 Nov, 5 Nov, 6 Nov, 7 Nov, 8 Nov and 2 more');
  });
});
