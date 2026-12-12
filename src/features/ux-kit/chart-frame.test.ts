import { describe, expect, it } from 'vitest';
import { tickInterval } from './chart-frame';

describe('chart frame tick rule (owner P01: 1 year reads as 12 months)', () => {
  it('labels every step up to 12 (24 h shifts, 7 days, 6 and 12 months)', () => {
    expect([2, 7, 6, 12].map(tickInterval)).toEqual([0, 0, 0, 0]);
  });
  it('labels every 2nd week of a quarter and every 5th day of 30 days', () => {
    expect(tickInterval(13)).toBe(1);
    expect(tickInterval(30)).toBe(4);
  });
});
