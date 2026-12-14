import { describe, expect, it } from 'vitest';
import { plantMonthAt, plantMonthStart, presetBounds, type PlantMonthClock } from './window-bounds';

/** Owner 14 Dec 2026: the month presets cover whole plant months (the production-day start of the 1st → now). */
const TEHRAN: PlantMonthClock = { timeZone: 'Asia/Tehran', dayStart: '06:00', calendarSystem: 'gregorian' };
const PERSIAN: PlantMonthClock = { ...TEHRAN, calendarSystem: 'persian' };
/** 14 Dec 2026 12:00 plant time (UTC+03:30) */
const NOW = Date.parse('2026-12-14T08:30:00.000Z');
const live = (key: '24h' | '7d' | '30d' | '3m' | '6m' | '1y') => ({ key, offset: 0 });

describe('presetBounds — Gregorian plant, day start 06:00', () => {
  it('1 year = 1 Jan 06:00 plant time → now; 6 months from 1 Jul; 3 months from 1 Oct', () => {
    expect(presetBounds(live('1y'), NOW, TEHRAN)).toEqual({ from: '2026-01-01T02:30:00.000Z', to: '2026-12-14T08:30:00.000Z' });
    expect(presetBounds(live('6m'), NOW, TEHRAN).from).toBe('2026-07-01T02:30:00.000Z');
    expect(presetBounds(live('3m'), NOW, TEHRAN).from).toBe('2026-10-01T02:30:00.000Z');
  });

  it('before the day start on the 1st the production day still belongs to the month before', () => {
    const early = Date.parse('2026-12-01T01:30:00.000Z'); // 1 Dec 05:00 plant time = production day 30 Nov
    expect(presetBounds(live('3m'), early, TEHRAN).from).toBe('2026-09-01T02:30:00.000Z');
    expect(presetBounds(live('1y'), early, TEHRAN).from).toBe('2025-12-01T02:30:00.000Z');
  });

  it('on the 1st at the day start itself the new month has begun', () => {
    const first = Date.parse('2026-12-01T02:30:00.000Z'); // 1 Dec 06:00 plant time
    expect(presetBounds(live('3m'), first, TEHRAN)).toEqual({ from: '2026-10-01T02:30:00.000Z', to: '2026-12-01T02:30:00.000Z' });
    expect(presetBounds(live('1y'), first, TEHRAN).from).toBe('2026-01-01T02:30:00.000Z');
  });

  it('crosses the year: 1 year in February starts on 1 March of the year before', () => {
    expect(presetBounds(live('1y'), Date.parse('2027-02-10T08:30:00.000Z'), TEHRAN).from).toBe('2026-03-01T02:30:00.000Z');
  });

  it('without a day start the months start at midnight', () => {
    expect(presetBounds(live('1y'), NOW, { ...TEHRAN, dayStart: null }).from).toBe('2025-12-31T20:30:00.000Z');
  });

  it('stepped back: the N whole months before', () => {
    expect(presetBounds({ key: '3m', offset: 1 }, NOW, TEHRAN)).toEqual({ from: '2026-07-01T02:30:00.000Z', to: '2026-10-01T02:30:00.000Z' });
  });

  it('a look-ahead extends only the end', () => {
    expect(presetBounds(live('1y'), NOW, TEHRAN, 3_600_000)).toEqual({ from: '2026-01-01T02:30:00.000Z', to: '2026-12-14T09:30:00.000Z' });
  });
});

describe('presetBounds — day presets and an unknown clock stay rolling', () => {
  it('24 h, 7 and 30 days end now, minute-stable', () => {
    expect(presetBounds(live('30d'), NOW, TEHRAN)).toEqual({ from: '2026-11-14T08:30:00.000Z', to: '2026-12-14T08:30:00.000Z' });
    expect(presetBounds(live('24h'), NOW + 10_000, TEHRAN)).toEqual({ from: '2026-12-13T08:31:00.000Z', to: '2026-12-14T08:31:00.000Z' });
    expect(presetBounds({ key: '7d', offset: 1 }, NOW, TEHRAN)).toEqual({ from: '2026-11-30T08:30:00.000Z', to: '2026-12-07T08:30:00.000Z' });
  });

  it('a month preset is its rolling length until the plant clock answers', () => {
    expect(presetBounds(live('1y'), NOW, null)).toEqual({ from: '2025-12-14T08:30:00.000Z', to: '2026-12-14T08:30:00.000Z' });
  });
});

describe('presetBounds — Persian-calendar plant', () => {
  it('the plant month is the Jalali month of the production day', () => {
    expect(plantMonthAt(NOW, PERSIAN)).toBe('1405-09');
    expect(plantMonthAt(Date.parse('2026-11-22T01:30:00.000Z'), PERSIAN)).toBe('1405-08'); // 1 Azar 05:00 = production day 30 Aban
  });

  it('1 year = 1 Dey 1404 06:00 → now (12 Jalali months); 3 months from 1 Mehr 1405', () => {
    expect(presetBounds(live('1y'), NOW, PERSIAN)).toEqual({ from: '2025-12-22T02:30:00.000Z', to: '2026-12-14T08:30:00.000Z' });
    expect(presetBounds(live('3m'), NOW, PERSIAN).from).toBe('2026-09-23T02:30:00.000Z');
  });

  it('the 1st of a Jalali month at the day start', () => {
    expect(plantMonthStart('1405-09', PERSIAN)).toBe(Date.parse('2026-11-22T02:30:00.000Z'));
    expect(plantMonthStart('not-a-month', PERSIAN)).toBeNull();
  });
});
