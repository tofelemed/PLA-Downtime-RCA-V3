import { describe, expect, it } from 'vitest';
import { dayToggles, daysListOf, daysTextOf, daysWords, NO_DAYS } from './calendar-days';

describe('shift days in the plant week order (page 52 rulings 17, 19)', () => {
  it('orders the toggles from the plant week start (callers wait for it: no default, Task 1.6)', () => {
    expect(dayToggles('saturday').map((d) => d.short)).toEqual(['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
    expect(dayToggles('monday').map((d) => d.short)).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
    expect(dayToggles('saturday').map((d) => d.iso)).toEqual([6, 7, 1, 2, 3, 4, 5]);
  });

  it('keeps the stored ISO weekdays: text round trip, none chosen is the sentinel', () => {
    expect(daysTextOf([7, 6])).toBe('6,7');
    expect(daysListOf(daysTextOf([1, 3, 5]))).toEqual([1, 3, 5]);
    expect(daysTextOf([])).toBe(NO_DAYS);
    expect(daysListOf(NO_DAYS)).toEqual([]);
  });

  it('reads the days as names in the week order, or "Every day"', () => {
    expect(daysWords([6, 7, 1, 2, 3], 'saturday')).toBe('Sat, Sun, Mon, Tue, Wed');
    expect(daysWords([], 'saturday')).toBe('Every day');
    expect(daysWords(undefined, 'monday')).toBe('Every day');
  });
});
