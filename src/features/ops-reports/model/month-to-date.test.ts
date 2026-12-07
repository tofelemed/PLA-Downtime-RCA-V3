import { describe, expect, it } from 'vitest';
import { lastProductionDate, monthStartOf, monthToDateDays, twelveMonthDays } from './month-to-date';

const TZ = 'Asia/Tehran';
const GREGORIAN = { dayStart: '06:00', timeZone: TZ, calendar: 'gregorian' as const };

describe('month to date (R1)', () => {
  it('ends on the production day holding the instant before the window end', () => {
    // 06:00 Tehran (+03:30) on 18 Oct = 02:30 UTC: the window covers the production day of 17 Oct
    expect(lastProductionDate('2026-10-18T02:30:00.000Z', '06:00', TZ)).toBe('2026-10-17');
    expect(lastProductionDate('2026-10-18T10:00:00.000Z', '06:00', TZ)).toBe('2026-10-18');
  });

  it('covers the production days from the first of that Gregorian month; the server cuts their window (1.8b)', () => {
    expect(monthToDateDays({ to: '2026-10-18T02:30:00.000Z' }, GREGORIAN)).toEqual({ start: '2026-10-01', end: '2026-10-17' });
  });

  it('a window ending on the 1st at day start is the whole previous month', () => {
    expect(monthToDateDays({ to: '2026-11-01T02:30:00.000Z' }, GREGORIAN)).toEqual({ start: '2026-10-01', end: '2026-10-31' });
  });

  it('follows a Persian financial calendar: 17 Oct 2026 is 25 Mehr 1405, the month began 23 Sep', () => {
    expect(monthStartOf('2026-10-17', 'persian')).toBe('2026-09-23');
    expect(monthToDateDays({ to: '2026-10-18T02:30:00.000Z' }, { ...GREGORIAN, calendar: 'persian' })?.start).toBe('2026-09-23');
  });

  it('is null for an invalid end', () => {
    expect(monthToDateDays({ to: 'not a date' }, GREGORIAN)).toBeNull();
  });
});

describe('twelve-month window (R12)', () => {
  it('starts at the first production day eleven months before the window’s last month', () => {
    expect(twelveMonthDays({ to: '2026-10-18T02:30:00.000Z' }, GREGORIAN)).toEqual({ start: '2025-11-01', end: '2026-10-17' });
    expect(twelveMonthDays({ to: '2027-01-10T02:30:00.000Z' }, GREGORIAN)?.start).toBe('2026-02-01');
    // a Persian-calendar plant counts Solar Hijri months: 17 Oct 2026 is 25 Mehr 1405, so the window opens
    // on 1 Aban 1404 (23 Oct 2025), as the server groups its months (settings audit, 21 Oct 2026)
    expect(twelveMonthDays({ to: '2026-10-18T02:30:00.000Z' }, { ...GREGORIAN, calendar: 'persian' })?.start).toBe('2025-10-23');
  });
});
