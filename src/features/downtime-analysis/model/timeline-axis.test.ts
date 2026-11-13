import { describe, expect, it } from 'vitest';
import { formatShortDate, type CalendarPreference } from '@/lib/dates';
import { axisTicks } from './timeline-axis';

const LATIN: CalendarPreference = { calendar: 'gregorian', digits: 'latin' };
const PLANT = { timeZone: 'Asia/Tehran', dayStart: '06:00', pref: LATIN };
const TO = '2026-11-10T09:23:00.000Z';
const daysBefore = (days: number) => new Date(Date.parse(TO) - days * 86_400_000).toISOString();
const windowOf = (days: number) => ({ from: daysBefore(days), to: TO });
const labels = (ticks: ReadonlyArray<{ label: string }>) => ticks.map((tick) => tick.label);

describe('stop timeline axis (layout only)', () => {
  it('30 days: every 5 days at the production-day start', () => {
    const ticks = axisTicks(windowOf(30), PLANT);
    expect(labels(ticks)).toEqual(['12 Oct', '17 Oct', '22 Oct', '27 Oct', '1 Nov', '6 Nov']);
    expect(ticks[0].left).toBeCloseTo(2.377, 2);
  });

  it('7 days: every day', () => {
    expect(labels(axisTicks(windowOf(7), PLANT))).toEqual(['4 Nov', '5 Nov', '6 Nov', '7 Nov', '8 Nov', '9 Nov', '10 Nov']);
  });

  it('90 days: every 14 days, at most 8 ticks', () => {
    const ticks = axisTicks(windowOf(90), PLANT);
    expect(ticks.length).toBeLessThanOrEqual(8);
    expect(labels(ticks).slice(0, 3)).toEqual(['13 Aug', '27 Aug', '10 Sep']);
  });

  it('24 h: every 3 hours, the first tick of a production day carries its date', () => {
    const ticks = axisTicks(windowOf(1), PLANT);
    expect(labels(ticks)).toEqual(['9 Nov 15:00', '18:00', '21:00', '00:00', '03:00', '10 Nov 06:00', '09:00', '12:00']);
    expect(ticks[1].left - ticks[0].left).toBeCloseTo(12.5, 6);
  });

  it('lefts stay in [0, 100]', () => {
    for (const days of [1, 2, 3, 7, 30, 90, 200]) {
      const ticks = axisTicks(windowOf(days), PLANT);
      expect(ticks.length).toBeGreaterThan(0);
      expect(ticks.length).toBeLessThanOrEqual(8);
      expect(ticks.every((tick) => tick.left >= 0 && tick.left <= 100)).toBe(true);
    }
  });

  it('Persian calendar and digits follow the preference', () => {
    const pref: CalendarPreference = { calendar: 'persian', digits: 'persian' };
    const ticks = axisTicks(windowOf(30), { ...PLANT, pref });
    expect(ticks[0].label).toBe(formatShortDate('2026-10-12', pref, false));
    expect(ticks[0].label).toMatch(/[۰-۹]/);
    expect(axisTicks(windowOf(1), { ...PLANT, pref })[1].label).toBe('۱۸:۰۰');
  });

  it('calendar day start 00:00 when the site has none', () => {
    const ticks = axisTicks(windowOf(30), { ...PLANT, dayStart: '00:00' });
    expect(labels(ticks)[0]).toBe('12 Oct');
    expect(ticks[0].left).toBeCloseTo((11 + 7 / 60) / 720 * 100, 3);
  });

  it('no window, no ticks', () => {
    expect(axisTicks({ from: TO, to: TO }, PLANT)).toEqual([]);
  });
});
