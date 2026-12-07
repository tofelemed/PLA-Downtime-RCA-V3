import { grepSources, sourceFiles } from '../../../test/support/source-scan';

/** P4 4.8 (T01, T03, T08): the PLA cadence builds day periods; the calendar is never switched to a daily one. */
describe('daily-calendar mechanism hygiene', () => {
  it('the daily-calendar switch, its grain guard and the 23 h rule are gone', () => {
    expect(sourceFiles()).toContain('src/main.ts');
    expect(
      grepSources(
        /spansOperationalDay|DAILY_CALENDAR_MARKER|GRAIN_CHANGE_UNSUPPORTED|LossAccountingCalendarService|SWITCH_CROSSES_CALCULATION/,
        { except: ['src/database/migrations/'] },
      ),
    ).toEqual([]);
  });
});
