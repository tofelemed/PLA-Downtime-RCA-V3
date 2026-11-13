import { describe, expect, it } from 'vitest';
import { stopSinceText } from './stop-since';

const TEHRAN = { timeZone: 'Asia/Tehran', calendar: 'gregorian', digits: 'latin' } as const;

/** Page 13 ruling 22: a current stop says when it began in the owner's short date form, the date only when not today. */
describe('stopSinceText', () => {
  it('same day: time only', () => {
    // 19:41 and 23:00 plant time (UTC+03:30) on 23 Oct
    expect(stopSinceText('2026-10-23T16:11:00.000Z', '2026-10-23T19:30:00.000Z', TEHRAN)).toBe('Since 19:41');
  });

  it('other day: the short date and time', () => {
    expect(stopSinceText('2026-10-23T16:11:00.000Z', '2026-10-25T08:00:00.000Z', TEHRAN)).toBe('Since 23 Oct 19:41');
  });

  it('other year: the year as well', () => {
    expect(stopSinceText('2025-12-30T18:30:00.000Z', '2026-01-02T08:00:00.000Z', TEHRAN)).toBe('Since 30 Dec 2025 22:00');
  });

  it('the plant date decides "today", not the UTC date', () => {
    // 01:30 plant time on 24 Oct is still 23 Oct in UTC
    expect(stopSinceText('2026-10-23T20:30:00.000Z', '2026-10-23T21:00:00.000Z', TEHRAN)).toBe('Since 00:00');
  });

  it('Persian digits follow the plant setting', () => {
    expect(stopSinceText('2026-10-23T16:11:00.000Z', '2026-10-23T19:30:00.000Z', { ...TEHRAN, digits: 'persian' })).toBe('Since ۱۹:۴۱');
  });
});
