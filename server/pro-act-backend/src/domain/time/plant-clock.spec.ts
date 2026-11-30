import { Settings } from 'luxon';
import {
  HDPE_06,
  HDPE_06_THEN_07,
  NEW_YORK_06,
  NO_CALENDAR,
} from '../../../test/fixtures/time/hdpe-clock';
import { resolveDayStart } from './day-start-resolution';
import { PlantClock, PlantClockSettings } from './plant-clock';

/** A clock in `timeZone` whose one calendar version starts its days at `dayStart` from 2026-01-01. */
function clockAt(timeZone: string, dayStart: string): PlantClock {
  const settings: PlantClockSettings = {
    ...NEW_YORK_06,
    timeZone,
    dayStarts: [{ ...NEW_YORK_06.dayStarts[0], dayStart }],
  };
  return new PlantClock(settings);
}

const iso = (dates: readonly { localDate: string; start: Date; end: Date }[]) =>
  dates.map((d) => [d.localDate, d.start.toISOString(), d.end.toISOString()]);

/**
 * The plant clock (Task 1.3, owner #4–#8): production day, day window, week, month and weekend of a plant,
 * from its zone and the day start of the calendar version in force. Review focus 1, 3, 4 and 5.
 */
describe('PlantClock', () => {
  it('04:00 Tehran on 3 Nov belongs to production day 2 Nov (day start 06:00)', () => {
    const clock = new PlantClock(HDPE_06);
    expect(clock.operationalDateAt(new Date('2026-11-03T00:30:00Z'))).toBe(
      '2026-11-02',
    );
    expect(clock.dayWindow('2026-11-02')).toEqual({
      start: new Date('2026-11-02T02:30:00Z'),
      end: new Date('2026-11-03T02:30:00Z'),
    });
  });

  it('keys HDPE weeks from Saturday and months in the Persian calendar', () => {
    const clock = new PlantClock(HDPE_06);
    expect(clock.weekKey('2026-11-02')).toBe('2026-10-31');
    expect(clock.monthKey('2026-11-02')).toBe('1405-08');
    expect(clock.isWeekend('2026-11-05')).toBe(true); // Thursday
    expect(clock.isWeekend('2026-11-07')).toBe(false); // Saturday
  });

  it('a day-start change 06:00 → 07:00 on 1 Dec makes 30 Nov 25 h with no gap (review focus 3)', () => {
    const clock = new PlantClock(HDPE_06_THEN_07);
    expect(clock.dayWindow('2026-11-30')).toEqual({
      start: new Date('2026-11-30T02:30:00Z'),
      end: new Date('2026-12-01T03:30:00Z'),
    });
    expect(clock.operationalDateAt(new Date('2026-12-01T03:00:00Z'))).toBe(
      '2026-11-30',
    );
    expect(clock.dayWindow('2026-12-01').start).toEqual(
      clock.dayWindow('2026-11-30').end,
    );
  });

  it('New York DST days are 25 h and 23 h and touch (R1)', () => {
    const clock = new PlantClock(NEW_YORK_06);
    expect(clock.dayWindow('2026-10-31')).toEqual({
      start: new Date('2026-10-31T10:00:00Z'),
      end: new Date('2026-11-01T11:00:00Z'),
    });
    expect(clock.dayWindow('2027-03-13')).toEqual({
      start: new Date('2027-03-13T11:00:00Z'),
      end: new Date('2027-03-14T10:00:00Z'),
    });
    const days = clock.daysIn({
      start: new Date('2026-10-30T10:00:00Z'),
      end: new Date('2026-11-03T11:00:00Z'),
    });
    expect(days).toHaveLength(4); // 30 Oct, 31 Oct (25 h), 1 Nov, 2 Nov — an empty list must fail (B-1.3 a)
    days.slice(1).forEach((d, i) => expect(d.start).toEqual(days[i].end));
  });

  it('03:00 on 1 Dey 1405 is still Azar (review focus 5)', () => {
    const clock = new PlantClock(HDPE_06);
    const date = clock.operationalDateAt(new Date('2026-12-21T23:30:00Z'));
    expect(date).toBe('2026-12-21');
    expect(clock.monthKey(date)).toBe('1405-09');
  });

  it('without a published calendar it refuses day maths instead of guessing (review focus 4)', () => {
    const clock = new PlantClock(NO_CALENDAR);
    expect(clock.hasCalendar()).toBe(false);
    expect(() =>
      clock.operationalDateAt(new Date('2026-11-03T00:30:00Z')),
    ).toThrow(expect.objectContaining({ code: 'NO_PUBLISHED_CALENDAR' }));
    expect(clock.weekKey('2026-11-02')).toBe('2026-10-31');
  });

  it('resolves a date before the first version to the first version, between versions to the earlier one', () => {
    expect(
      resolveDayStart(HDPE_06_THEN_07.dayStarts, '2026-09-01').dayStart,
    ).toBe('06:00');
    expect(
      resolveDayStart(
        [
          { ...HDPE_06_THEN_07.dayStarts[0], effectiveTo: '2026-11-15' },
          HDPE_06_THEN_07.dayStarts[1],
        ],
        '2026-11-20',
      ).dayStart,
    ).toBe('06:00');
  });

  it('an ambiguous day start (01:30 on the New York fall-back night) is the later 01:30 whatever today is (Task 1.5 ruling, as Postgres)', () => {
    const realNow = Settings.now;
    try {
      for (const today of ['2026-07-01T12:00:00Z', '2026-12-01T12:00:00Z']) {
        Settings.now = () => Date.parse(today);
        const clock = clockAt('America/New_York', '01:30');
        expect(clock.dayWindow('2026-11-01').start).toEqual(
          new Date('2026-11-01T06:30:00Z'),
        );
        expect(clock.dayWindow('2026-10-31').end).toEqual(
          new Date('2026-11-01T06:30:00Z'),
        );
        expect(clock.operationalDateAt(new Date('2026-11-01T06:00:00Z'))).toBe(
          '2026-10-31',
        );
      }
    } finally {
      Settings.now = realNow;
    }
  });

  it('a day start in a spring-forward gap lands after the gap (stored versions only; new ones are refused)', () => {
    const clock = clockAt('America/New_York', '02:30');
    expect(clock.dayWindow('2026-03-08').start).toEqual(
      new Date('2026-03-08T07:30:00Z'),
    );
  });

  it('daysIn refuses a window longer than its day cap instead of cutting it short (Task 1.5 ruling)', () => {
    const clock = new PlantClock(HDPE_06);
    const window = {
      start: new Date('2026-11-01T02:30:00Z'),
      end: new Date('2026-11-11T02:30:00Z'),
    };
    expect(clock.daysIn(window, 10)).toHaveLength(10);
    expect(() => clock.daysIn(window, 9)).toThrow(
      'the window spans more than 9 production days',
    );
  });
});

/** The legacy `calendarDays` / `operationalDateOf` cases (moved from `calendar-basis.spec.ts`, Task 1.5, A18b). */
describe('PlantClock.daysIn and operationalDateAt (production days over calendar time)', () => {
  it('cuts a UTC window at the 06:00 Asia/Tehran day start and clips both ends', () => {
    const days = new PlantClock(HDPE_06).daysIn({
      start: new Date('2027-03-01T00:00:00Z'),
      end: new Date('2027-03-03T00:00:00Z'),
    });
    expect(iso(days)).toEqual([
      ['2027-02-28', '2027-03-01T00:00:00.000Z', '2027-03-01T02:30:00.000Z'],
      ['2027-03-01', '2027-03-01T02:30:00.000Z', '2027-03-02T02:30:00.000Z'],
      ['2027-03-02', '2027-03-02T02:30:00.000Z', '2027-03-03T00:00:00.000Z'],
    ]);
  });

  it('a spring-forward day is 23 h long, never forced to 24 h', () => {
    const [day] = clockAt('Europe/Berlin', '00:00').daysIn({
      start: new Date('2027-03-27T23:00:00Z'),
      end: new Date('2027-03-28T22:00:00Z'),
    });
    expect(day.localDate).toBe('2027-03-28');
    expect((day.end.getTime() - day.start.getTime()) / 3_600_000).toBe(23);
  });

  it('names an instant before the day start by the previous operational date', () => {
    expect(
      new PlantClock(HDPE_06).operationalDateAt(
        new Date('2027-03-01T01:00:00Z'),
      ),
    ).toBe('2027-02-28');
  });

  it('an empty window has no day', () => {
    const instant = new Date('2027-03-01T02:30:00Z');
    expect(
      clockAt('UTC', '00:00').daysIn({ start: instant, end: instant }),
    ).toEqual([]);
  });
});
