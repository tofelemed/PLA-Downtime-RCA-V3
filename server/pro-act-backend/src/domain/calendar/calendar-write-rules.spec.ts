import { assertNewCalendarRules } from './calendar-write-rules';
import { CalendarDefinition, CalendarDefinitionError } from './calendar.types';
import { generateShifts } from './shift-generator';

/** F8: Marun runs 2 × 12 h from 06:00 Tehran. */
function hdpe06(exclusion: { from: string; to: string }): CalendarDefinition {
  return {
    timezone: 'Asia/Tehran',
    operationalDayStart: '06:00',
    shiftTemplates: [
      { name: 'Day', startLocal: '06:00', endLocal: '18:00' },
      { name: 'Night', startLocal: '18:00', endLocal: '06:00' },
    ],
    workingIntervals: [],
    holidays: [],
    exclusions: [
      {
        ...exclusion,
        reason: 'Extruder screen change',
        kind: 'planned_shutdown',
      },
    ],
  };
}

/** A stored (legacy) version: its exclusion instants have no seconds, as rows written before 1.2 may hold. */
const legacy = hdpe06({
  from: '2026-11-05T08:00+03:30',
  to: '2026-11-05T10:00+03:30',
});

describe('assertNewCalendarRules (write boundary only, A04)', () => {
  it('refuses a seconds-less exclusion for a new version, while a stored version with one still generates shifts', () => {
    expect(() => assertNewCalendarRules(legacy)).toThrow(
      CalendarDefinitionError,
    );
    expect(() =>
      generateShifts(legacy, { from: '2026-11-01', to: '2026-11-08' }),
    ).not.toThrow();
  });

  it('names the exclusion rule with the existing INVALID_EXCLUSION code', () => {
    let thrown: unknown;
    try {
      assertNewCalendarRules(legacy);
    } catch (error: unknown) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(CalendarDefinitionError);
    expect(thrown).toMatchObject({
      code: 'INVALID_EXCLUSION',
      message: 'exclusion instants need seconds and an offset',
    });
  });

  it('refuses a seconds-less `to` alone and accepts instants with seconds and an offset', () => {
    expect(() =>
      assertNewCalendarRules(
        hdpe06({ from: '2026-11-05T08:00:00+03:30', to: '2026-11-05T10:00Z' }),
      ),
    ).toThrow(CalendarDefinitionError);
    expect(() =>
      assertNewCalendarRules(
        hdpe06({
          from: '2026-11-05T08:00:00+03:30',
          to: '2026-11-05T06:30:00Z',
        }),
      ),
    ).not.toThrow();
  });
});
