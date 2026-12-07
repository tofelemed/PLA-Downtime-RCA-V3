import { responseDayStart } from './day-start-text';

describe('responseDayStart (downtime calendarBasis.operationalDayStart, ruling c1)', () => {
  it('writes the plant clock day start as HH:MM:SS', () => {
    expect(responseDayStart('06:00')).toBe('06:00:00');
    expect(responseDayStart('07:30')).toBe('07:30:00');
  });

  it('keeps a value that already carries seconds', () => {
    expect(responseDayStart('06:00:00')).toBe('06:00:00');
  });
});
