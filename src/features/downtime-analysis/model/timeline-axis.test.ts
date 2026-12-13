import { describe, expect, it } from 'vitest';
import { productionDatesOf } from '@/features/pla-analytics/model/window-range';
import { formatShortDate, type CalendarPreference } from '@/lib/dates';
import { tehranDayRange } from '@/test/plant-clock-view';
import { axisTicks, dayTicks } from './timeline-axis';

const LATIN: CalendarPreference = { calendar: 'gregorian', digits: 'latin' };
const PLANT = { timeZone: 'Asia/Tehran', pref: LATIN };
const TO = '2026-11-10T09:23:00.000Z';
const daysBefore = (days: number) => new Date(Date.parse(TO) - days * 86_400_000).toISOString();
const windowOf = (days: number) => ({ from: daysBefore(days), to: TO });
/** The server's production days (06:00 Tehran) the window touches, as `/v2/plant-clock` cuts them. */
const serverDays = (window: { from: string; to: string }) => {
  const dates = productionDatesOf(window, 'Asia/Tehran', '06:00');
  return tehranDayRange(dates.start, dates.end).days;
};
const ticksOf = (days: number, plant = PLANT) => axisTicks(windowOf(days), plant, serverDays(windowOf(days)));
const labels = (ticks: ReadonlyArray<{ label: string }>) => ticks.map((tick) => tick.label);

describe('stop timeline axis (layout only)', () => {
  it('30 days: every 5 days at the production-day start', () => {
    const ticks = ticksOf(30);
    expect(labels(ticks)).toEqual(['12 Oct', '17 Oct', '22 Oct', '27 Oct', '1 Nov', '6 Nov']);
    expect(ticks[0].left).toBeCloseTo(2.377, 2);
  });

  it('7 days: every day', () => {
    expect(labels(ticksOf(7))).toEqual(['4 Nov', '5 Nov', '6 Nov', '7 Nov', '8 Nov', '9 Nov', '10 Nov']);
  });

  it('90 days: every 14 days, at most 8 ticks', () => {
    const ticks = ticksOf(90);
    expect(ticks.length).toBeLessThanOrEqual(8);
    expect(labels(ticks).slice(0, 3)).toEqual(['13 Aug', '27 Aug', '10 Sep']);
  });

  it('1 year: one tick per plant month, the year on the first tick and at each new year (owner 13 Dec 2026)', () => {
    const ticks = ticksOf(365);
    expect(labels(ticks)).toEqual(['Dec 2025', 'Jan 2026', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov']);
    expect(ticks.every((tick) => tick.left > 0 && tick.left < 100)).toBe(true);
  });

  it('1 year on a Persian plant: the Jalali months, from the first day of each', () => {
    const pref: CalendarPreference = { calendar: 'persian', digits: 'latin' };
    expect(labels(ticksOf(365, { ...PLANT, pref })).slice(0, 3)).toEqual(['Azar 1404', 'Dey', 'Bahman']);
  });

  it('24 h: every 3 hours, the first tick of a production day carries its date', () => {
    const ticks = ticksOf(1);
    expect(labels(ticks)).toEqual(['9 Nov 15:00', '18:00', '21:00', '00:00', '03:00', '10 Nov 06:00', '09:00', '12:00']);
    expect(ticks[1].left - ticks[0].left).toBeCloseTo(12.5, 6);
  });

  it('lefts stay in [0, 100]', () => {
    for (const days of [1, 2, 3, 7, 30, 90, 200]) {
      const ticks = ticksOf(days);
      expect(ticks.length).toBeGreaterThan(0);
      expect(ticks.length).toBeLessThanOrEqual(8);
      expect(ticks.every((tick) => tick.left >= 0 && tick.left <= 100)).toBe(true);
    }
  });

  it('Persian calendar and digits follow the preference', () => {
    const pref: CalendarPreference = { calendar: 'persian', digits: 'persian' };
    const ticks = ticksOf(30, { ...PLANT, pref });
    expect(ticks[0].label).toBe(formatShortDate('2026-10-12', pref, false));
    expect(ticks[0].label).toMatch(/[۰-۹]/);
    expect(ticksOf(1, { ...PLANT, pref })[1].label).toBe('۱۸:۰۰');
  });

  it('no server days yet (the range is loading): no ticks, never a guessed day start', () => {
    expect(axisTicks(windowOf(30), PLANT, [])).toEqual([]);
    expect(axisTicks(windowOf(1), PLANT, [])).toEqual([]);
  });

  it('no window, no ticks', () => {
    expect(axisTicks({ from: TO, to: TO }, PLANT, serverDays(windowOf(1)))).toEqual([]);
  });

  // Task 1.8b (B-1.8b): New York, 31 Oct 2026 is 25 h (DST ends 1 Nov 02:00 inside that production day)
  it('day ticks sit on the server day starts, including a 25 h DST day', () => {
    const days = [
      { date: '2026-10-30', start: '2026-10-30T10:00:00.000Z', end: '2026-10-31T10:00:00.000Z' },
      { date: '2026-10-31', start: '2026-10-31T10:00:00.000Z', end: '2026-11-01T11:00:00.000Z' },
      { date: '2026-11-01', start: '2026-11-01T11:00:00.000Z', end: '2026-11-02T11:00:00.000Z' },
    ];
    const ticks = dayTicks(days);
    expect(ticks.map((t) => t.toISOString())).toEqual(days.map((d) => d.start));
    expect(ticks[2].getTime() - ticks[1].getTime()).toBe(25 * 3_600_000);
    const axis = axisTicks({ from: '2026-10-30T10:00:00.000Z', to: '2026-11-02T11:00:00.000Z' }, { timeZone: 'America/New_York', pref: LATIN }, days);
    expect(axis.map((tick) => tick.left)).toEqual([0, (24 / 73) * 100, (49 / 73) * 100]);
  });
});
