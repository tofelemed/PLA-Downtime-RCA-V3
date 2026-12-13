import { describe, expect, it } from 'vitest';
import { dayAccountedNotice } from './day-accounted-notice';

const textOf = (days: ReturnType<typeof day>[]) => dayAccountedNotice(days, {})?.text;
const LEAD = 'Recorded as one daily total, so no shift or crew figures: ';
const day = (localDate: string, unitId = 'u1') => ({ unitId, localDate, periodId: `p-${localDate}`, planId: null });

describe('dayAccountedNotice (owner 13 Dec 2026, round 3)', () => {
  it('one compact line of dates, each once and in order; none without days', () => {
    expect(textOf([day('2026-11-04'), day('2026-10-28'), day('2026-10-28', 'u2')])).toBe(`${LEAD}28 Oct, 4 Nov`);
    expect(dayAccountedNotice([day('2026-11-04')], {})?.testId).toBe('day-accounted-note');
    expect(dayAccountedNotice([], {})).toBeNull();
  });

  it('the year when the dates span years; more than eight dates are counted', () => {
    expect(textOf([day('2026-12-31'), day('2027-01-01')])).toBe(`${LEAD}31 Dec 2026, 1 Jan 2027`);
    const many = Array.from({ length: 10 }, (_, index) => day(`2026-11-${String(index + 1).padStart(2, '0')}`));
    expect(textOf(many)).toBe(`${LEAD}1 Nov, 2 Nov, 3 Nov, 4 Nov, 5 Nov, 6 Nov, 7 Nov, 8 Nov and 2 more`);
  });
});
