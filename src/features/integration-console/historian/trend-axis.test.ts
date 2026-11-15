import { describe, expect, it } from 'vitest';
import { formatShortDate, type CalendarPreference } from '@/lib/dates';
import { maxTicksFor, trendTicks } from './trend-axis';

const LATIN: CalendarPreference = { calendar: 'gregorian', digits: 'latin' };
const PLANT = { timeZone: 'Asia/Tehran', pref: LATIN };
const ms = (iso: string) => Date.parse(iso);
const labels = (ticks: ReadonlyArray<{ label: string }>) => ticks.map((tick) => tick.label);

// UI review 59.6 (fix round 9): a time scale whose ticks thin to what fits and mark the date where the day changes
describe('the historian trend axis (layout only)', () => {
  it('17 Oct 03:30 – 18 Oct 09:30 Tehran: every 3 hours, "18 Oct" on the first tick of the new day', () => {
    const ticks = trendTicks({ from: ms('2026-10-17T00:00:00Z'), to: ms('2026-10-18T06:00:00Z') }, PLANT, 12);
    expect(labels(ticks)).toEqual(['06:00', '09:00', '12:00', '15:00', '18:00', '21:00', '18 Oct', '03:00', '06:00', '09:00']);
    expect(ticks[6].at).toBe(ms('2026-10-17T20:30:00Z'));
  });

  it('thins to what fits: at most the ticks the width allows, each step a divisor of the day', () => {
    const span = { from: ms('2026-10-17T00:00:00Z'), to: ms('2026-10-18T06:00:00Z') };
    expect(labels(trendTicks(span, PLANT, 8))).toEqual(['06:00', '12:00', '18:00', '18 Oct', '06:00']);
    expect(labels(trendTicks(span, PLANT, 5))).toEqual(['06:00', '12:00', '18:00', '18 Oct', '06:00']);
    expect(labels(trendTicks(span, PLANT, 3))).toEqual(['12:00', '18 Oct']);
  });

  it('a short period ticks in minutes', () => {
    const ticks = trendTicks({ from: ms('2026-11-13T06:30:00Z'), to: ms('2026-11-13T07:30:00Z') }, PLANT, 8);
    expect(labels(ticks)).toEqual(['10:00', '10:10', '10:20', '10:30', '10:40', '10:50', '11:00']);
  });

  it('a long period ticks at plant midnights with the short date', () => {
    const ticks = trendTicks({ from: ms('2026-10-01T00:00:00Z'), to: ms('2026-10-31T00:00:00Z') }, PLANT, 8);
    expect(ticks.length).toBeLessThanOrEqual(8);
    expect(labels(ticks).slice(0, 3)).toEqual(['2 Oct', '7 Oct', '12 Oct']);
    expect(ticks[0].at).toBe(ms('2026-10-01T20:30:00Z'));
  });

  it('every tick lies inside the period', () => {
    for (const hours of [1, 6, 30, 24 * 7, 24 * 31]) {
      const span = { from: ms('2026-10-17T00:07:00Z'), to: ms('2026-10-17T00:07:00Z') + hours * 3_600_000 };
      const ticks = trendTicks(span, PLANT, 8);
      expect(ticks.length).toBeGreaterThan(0);
      expect(ticks.every((tick) => tick.at >= span.from && tick.at <= span.to)).toBe(true);
    }
  });

  it('Persian calendar and digits follow the preference', () => {
    const pref: CalendarPreference = { calendar: 'persian', digits: 'persian' };
    const ticks = trendTicks({ from: ms('2026-10-17T00:00:00Z'), to: ms('2026-10-18T06:00:00Z') }, { ...PLANT, pref }, 12);
    expect(ticks[0].label).toBe('۰۶:۰۰');
    expect(ticks[6].label).toBe(formatShortDate('2026-10-18', pref, false));
    expect(ticks[6].label).toMatch(/^[۰-۹]+ /);
  });

  it('no period, no ticks; the width decides how many fit', () => {
    expect(trendTicks({ from: 5, to: 5 }, PLANT, 8)).toEqual([]);
    expect(maxTicksFor(null)).toBe(8);
    expect(maxTicksFor(1200)).toBe(10);
    expect(maxTicksFor(330)).toBe(4);
    expect(maxTicksFor(100)).toBe(2);
  });
});
