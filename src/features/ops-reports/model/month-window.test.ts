import { describe, expect, it } from 'vitest';
import { monthDays } from './month-window';

describe('month window (R3)', () => {
  it('is the month’s production days, first to the day before the next month’s first; the server cuts the window (1.8b)', () => {
    expect(monthDays({ firstDate: '2026-09-23', endDate: '2026-10-23' })).toEqual({ start: '2026-09-23', end: '2026-10-22' });
  });
});
