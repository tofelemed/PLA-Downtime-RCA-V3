import { describe, expect, it } from 'vitest';
import { addCalendarDays, formatShortDateRange } from '@/lib/dates';
import { dayRangesText } from './day-ranges';

const GREGORIAN = { calendar: 'gregorian', digits: 'latin' } as const;

/** `count` consecutive production days from `first` (calendar arithmetic of the fixture only). */
const run = (first: string, count: number) => Array.from({ length: count }, (_, i) => addCalendarDays(first, i));

/** Page 13 ruling 18: the calendar-basis days of a unit read as short ranges, not one date after another. */
describe('dayRangesText', () => {
  it('collapses consecutive days', () => {
    expect(dayRangesText(run('2026-10-13', 30), GREGORIAN)).toBe('13 Oct – 11 Nov 2026');
    expect(dayRangesText([...run('2026-10-13', 4), ...run('2026-11-06', 6)], GREGORIAN)).toBe('13 – 16 Oct 2026, 6 – 11 Nov 2026');
    expect(dayRangesText(['2026-10-28'], GREGORIAN)).toBe('28 Oct 2026');
  });

  it('shows both years for a run across a year end; order and repeats of the list do not matter', () => {
    expect(dayRangesText(run('2025-12-30', 4), GREGORIAN)).toBe('30 Dec 2025 – 2 Jan 2026');
    expect(dayRangesText(['2026-10-15', '2026-10-13', '2026-10-14', '2026-10-14'], GREGORIAN)).toBe('13 – 15 Oct 2026');
    expect(dayRangesText([], GREGORIAN)).toBe('');
  });

  it('follows the plant calendar and digits', () => {
    const persian = { calendar: 'persian', digits: 'persian' } as const;
    const text = dayRangesText(run('2026-10-13', 4), persian);
    expect(text).toBe(formatShortDateRange('2026-10-13', '2026-10-16', persian));
    expect(text).toMatch(/[۰-۹]/);
    expect(text).not.toMatch(/[0-9]/);
  });
});
