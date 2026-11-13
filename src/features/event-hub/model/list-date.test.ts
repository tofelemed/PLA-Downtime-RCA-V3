import { describe, expect, it } from 'vitest';
import { listDateTime, withYearOutside } from './list-date';

const TEHRAN = { timeZone: 'Asia/Tehran' };
const NOW = '2026-11-10T09:23:00.000Z';

describe('list start dates (ruling 7): the short plant form, the year only when needed', () => {
  it('a window in this plant year: "29 Oct 09:30"', () => {
    const format = listDateTime({ from: '2026-10-11T09:23:00.000Z', to: '2026-11-10T09:23:00.000Z' }, TEHRAN, NOW);
    expect(format('2026-10-29T06:00:00.000Z')).toBe('29 Oct 09:30');
  });

  it('a window across a year end carries the year', () => {
    const format = listDateTime({ from: '2025-12-20T00:00:00.000Z', to: '2026-01-10T00:00:00.000Z' }, TEHRAN, '2026-01-10T00:00:00.000Z');
    expect(format('2025-12-30T18:30:00.000Z')).toBe('30 Dec 2025 22:00');
  });

  it('a window in an earlier year carries the year', () => {
    const format = listDateTime({ from: '2025-10-01T00:00:00.000Z', to: '2025-11-01T00:00:00.000Z' }, TEHRAN, NOW);
    expect(format('2025-10-29T06:00:00.000Z')).toBe('29 Oct 2025 09:30');
  });

  it('no window: the year when the value is not this year', () => {
    const format = listDateTime({}, TEHRAN, NOW);
    expect(format('2026-10-29T06:00:00.000Z')).toBe('29 Oct 09:30');
    expect(format('2025-10-29T06:00:00.000Z')).toBe('29 Oct 2025 09:30');
  });

  it('Persian digits follow the preference; nothing for no value', () => {
    const format = listDateTime({ from: '2026-10-11T09:23:00.000Z', to: '2026-11-10T09:23:00.000Z' }, { ...TEHRAN, digits: 'persian' }, NOW);
    expect(format('2026-10-29T06:00:00.000Z')).toBe('۲۹ Oct ۰۹:۳۰');
    expect(format(null)).toBe('—');
  });
});

describe('withYearOutside (page 18 ruling 13, the same year rule for RCA lists)', () => {
  it('an instant or a stored day outside the current plant year carries the year', () => {
    const outside = withYearOutside(TEHRAN, NOW);
    expect(outside('2026-10-29T06:00:00.000Z')).toBe(false);
    expect(outside('2025-10-29T06:00:00.000Z')).toBe(true);
    expect(outside('2026-11-30')).toBe(false);
    expect(outside('2025-11-30')).toBe(true);
  });

  it('the year is the plant calendar year', () => {
    const outside = withYearOutside({ ...TEHRAN, calendar: 'persian' }, NOW);
    expect(outside('2026-03-10')).toBe(true);
    expect(outside('2026-04-10')).toBe(false);
  });
});
