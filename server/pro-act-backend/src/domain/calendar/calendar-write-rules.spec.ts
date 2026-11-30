import {
  assertDayStartExists,
  assertNewCalendarRules,
} from './calendar-write-rules';
import {
  CalendarDefinition,
  CalendarDefinitionError,
  ShiftTemplate,
} from './calendar.types';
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

/** A shift template; `weekdays` fill its applies-on field (`daysOfWeek`, all seven when omitted). */
function s(
  name: string,
  startLocal: string,
  endLocal: string,
  weekdays?: number[],
): ShiftTemplate {
  return {
    name,
    startLocal,
    endLocal,
    ...(weekdays ? { daysOfWeek: weekdays } : {}),
  };
}

/** HDPE (F8) without exclusions; each case sets the day start and the templates. */
const base: CalendarDefinition = {
  ...hdpe06({ from: '', to: '' }),
  exclusions: [],
};

/** What `work` throws (undefined when it does not). */
function thrown(work: () => unknown): unknown {
  try {
    work();
  } catch (error: unknown) {
    return error;
  }
  return undefined;
}

describe('assertNewCalendarRules: the day starts on a shift start (T06, Task 1.5)', () => {
  it('refuses day start 06:00 with Day 08:00–20:00 / Night 20:00–08:00', () => {
    const error = thrown(() =>
      assertNewCalendarRules({
        ...base,
        operationalDayStart: '06:00',
        shiftTemplates: [
          s('Day', '08:00', '20:00'),
          s('Night', '20:00', '08:00'),
        ],
      }),
    );
    expect(error).toBeInstanceOf(CalendarDefinitionError);
    expect(error).toMatchObject({
      code: 'DAY_START_OFF_SHIFT_BOUNDARY',
      message:
        'the operational day must start when a shift starts (06:00 on Monday)',
    });
  });

  it('accepts HDPE Day 06:00–18:00 / Night 18:00–06:00 with day start 06:00 (F8), and the as-is 24 h Day shift 00:00 with day start 00:00', () => {
    expect(() =>
      assertNewCalendarRules({
        ...base,
        operationalDayStart: '06:00',
        shiftTemplates: [
          s('Day', '06:00', '18:00'),
          s('Night', '18:00', '06:00'),
        ],
      }),
    ).not.toThrow();
    expect(() =>
      assertNewCalendarRules({
        ...base,
        operationalDayStart: '00:00',
        shiftTemplates: [s('Day', '00:00', '00:00')],
      }),
    ).not.toThrow();
  });

  it('checks each weekday on its own: a Thursday-only Day shift from 08:00 breaks a 06:00 day start', () => {
    const templates = [
      s('Day', '06:00', '18:00', [1, 2, 3, 5, 6, 7]),
      s('Day Thu', '08:00', '20:00', [4]),
      s('Night', '18:00', '06:00'),
    ];
    const error = thrown(() =>
      assertNewCalendarRules({
        ...base,
        operationalDayStart: '06:00',
        shiftTemplates: templates,
      }),
    );
    expect(error).toMatchObject({
      code: 'DAY_START_OFF_SHIFT_BOUNDARY',
      message: expect.stringContaining('Thursday') as unknown,
    });
  });

  it('ignores weekdays on which no template applies (a plant that runs Monday to Friday only)', () => {
    expect(() =>
      assertNewCalendarRules({
        ...base,
        operationalDayStart: '06:00',
        shiftTemplates: [s('Day', '06:00', '18:00', [1, 2, 3, 4, 5])],
      }),
    ).not.toThrow();
  });

  it('a stored version with an off-boundary day start still generates shifts (write-time rule only, A04)', () => {
    const stored: CalendarDefinition = {
      ...base,
      operationalDayStart: '06:00',
      shiftTemplates: [
        s('Day', '08:00', '20:00'),
        s('Night', '20:00', '08:00'),
      ],
    };
    const range = { from: '2026-11-01', to: '2026-11-08' };
    expect(() => generateShifts(stored, range)).not.toThrow();
    expect(generateShifts(stored, range).instances).toHaveLength(16);
  });
});

describe('assertDayStartExists: a day start inside a DST gap is refused at write time (Task 1.5 ruling)', () => {
  const newYork = (operationalDayStart: string): CalendarDefinition => ({
    ...base,
    timezone: 'America/New_York',
    operationalDayStart,
    shiftTemplates: [
      s('Day', operationalDayStart, '14:00'),
      s('Night', '14:00', operationalDayStart),
    ],
  });

  it('refuses 02:30 in America/New_York: it does not exist on 2026-03-08 (nor on 2027-03-14)', () => {
    const error = thrown(() =>
      assertDayStartExists(newYork('02:30'), '2026-01-01'),
    );
    expect(error).toBeInstanceOf(CalendarDefinitionError);
    expect(error).toMatchObject({
      code: 'DAY_START_IN_DST_GAP',
      message: expect.stringContaining('2026-03-08') as unknown,
    });
    expect(
      thrown(() => assertDayStartExists(newYork('02:30'), '2026-04-01')),
    ).toMatchObject({
      code: 'DAY_START_IN_DST_GAP',
      message: expect.stringContaining('2027-03-14') as unknown,
    });
  });

  it('accepts the ambiguous 01:30 (it exists twice; the plant clock takes the later one) and any Tehran day start', () => {
    expect(() =>
      assertDayStartExists(newYork('01:30'), '2026-01-01'),
    ).not.toThrow();
    expect(() =>
      assertDayStartExists(newYork('06:00'), '2026-01-01'),
    ).not.toThrow();
    expect(() => assertDayStartExists(base, '2026-10-01')).not.toThrow();
  });
});
