import { describe, expect, it } from 'vitest';
import { formatShortDate } from '@/lib/dates';
import { periodLabel } from './period-label';

const inYear = (day: string) => formatShortDate(day, {}, day.slice(0, 4) !== '2026');

describe('periodLabel: the short form (page 30 ruling 20)', () => {
  it('a shift and a day-grain period', () => {
    expect(periodLabel('2026-10-17', 'A', inYear)).toBe('17 Oct · Shift A');
    expect(periodLabel('2026-10-30', 'Day', inYear)).toBe('30 Oct · Day');
    expect(periodLabel('2026-10-30', null, inYear)).toBe('30 Oct');
  });

  it('the year outside the plant year', () => {
    expect(periodLabel('2025-12-31', 'B', inYear)).toBe('31 Dec 2025 · Shift B');
  });
});
