import { describe, expect, it } from 'vitest';
import { formatShortDate, formatShortDateRange, formatShortDateTime } from './short-date';

/** Owner text rule (11 Nov 2026): dates read "7 Nov 11:45"; the plant calendar and digits still apply. */
describe('short dates', () => {
  it('writes an operational date as day, short month, year', () => {
    expect(formatShortDate('2026-10-12')).toBe('12 Oct 2026');
    expect(formatShortDate('2026-10-12', { calendar: 'persian' })).toBe('20 Mehr 1405');
    expect(formatShortDate('2026-10-12', { calendar: 'persian', digits: 'persian' })).toBe('۲۰ Mehr ۱۴۰۵');
    expect(formatShortDate('not a date')).toBe('—');
  });

  it('leaves out the year on request (page 6 ruling 12); the default keeps it', () => {
    expect(formatShortDate('2026-10-18', {}, false)).toBe('18 Oct');
    expect(formatShortDate('2026-10-18', {})).toBe('18 Oct 2026');
    expect(formatShortDate('2026-10-18', { calendar: 'persian', digits: 'persian' }, false)).toBe('۲۶ Mehr');
    expect(formatShortDate('not a date', {}, false)).toBe('—');
  });

  it('names the year once in a range of one year, both years across a new year', () => {
    expect(formatShortDateRange('2026-10-12', '2026-11-11')).toBe('12 Oct – 11 Nov 2026');
    expect(formatShortDateRange('2025-12-28', '2026-01-03')).toBe('28 Dec 2025 – 3 Jan 2026');
    expect(formatShortDateRange('2026-10-12', '2026-10-12')).toBe('12 Oct 2026');
    expect(formatShortDateRange('2026-10-01', '2026-10-07')).toBe('1 – 7 Oct 2026');
    expect(formatShortDateRange('2026-10-12', '2026-11-11', { calendar: 'persian' })).toBe('20 Mehr – 20 Aban 1405');
  });

  it('writes an instant on the plant clock as day, short month and time, no year', () => {
    expect(formatShortDateTime('2026-11-11T09:55:00.000Z', { timeZone: 'Asia/Tehran' })).toBe('11 Nov 13:25');
    expect(formatShortDateTime(null, { timeZone: 'Asia/Tehran' })).toBe('—');
    // a list whose window crosses a new year shows the year (SME check M8)
    expect(formatShortDateTime('2026-12-31T21:00:00.000Z', { timeZone: 'Asia/Tehran' }, true)).toBe('1 Jan 2027 00:30');
  });
});
