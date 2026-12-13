import { describe, expect, it } from 'vitest';
import { periodName, shiftWord } from './period-name';

const shortDay = (d: string) => `day ${d}`;

describe('periodName (owner P02 D14)', () => {
  it('names a whole-day period by its date only, whatever its shift name', () => {
    expect(periodName({ localDate: '2026-11-11', shiftName: 'Day', isDayGrain: true }, shortDay)).toBe('day 2026-11-11');
  });

  it('names a shift with its word, so a Day shift is not a whole day', () => {
    expect(periodName({ localDate: '2026-11-08', shiftName: 'Day', isDayGrain: false }, shortDay)).toBe('day 2026-11-08 · Day shift');
    expect(periodName({ localDate: '2026-11-08', shiftName: 'Night' }, shortDay)).toBe('day 2026-11-08 · Night shift');
  });

  it('puts Shift before a letter and keeps a name that already says shift', () => {
    expect(shiftWord('A')).toBe('Shift A');
    expect(shiftWord('Morning shift')).toBe('Morning shift');
  });

  it('names a period without a shift by its date', () => {
    expect(periodName({ localDate: '2026-11-08', shiftName: null }, shortDay)).toBe('day 2026-11-08');
  });
});
