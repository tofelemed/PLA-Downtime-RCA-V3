import { productionDateOf } from '../test-weeks/schedule';
import { REASONS } from '../train-catalog-codes';
import {
  crossCheckMinutes,
  extruderIdleStops,
  JOURNEY_DAYS,
  JOURNEY_PLA,
  JOURNEY_STOPS,
  JOURNEY_WINDOW,
  journeyStop,
  journeyWindowOf,
  OPERATOR_CODES,
  WORKED_SOURCE_RECODE,
} from './journey-schedule';

const minutes = (from: string, to: string) =>
  (Date.parse(to) - Date.parse(from)) / 60_000;

describe('journey days 28 and 29 Oct 2026 (owner, 8 Dec: re-seed the October journeys)', () => {
  it('each production day runs 06:00 → 06:00 Tehran (02:30Z → 02:30Z, 4.11b clock)', () => {
    expect(JOURNEY_DAYS).toEqual(['2026-10-28', '2026-10-29']);
    expect(journeyWindowOf('2026-10-28')).toEqual({
      from: '2026-10-28T02:30:00Z',
      to: '2026-10-29T02:30:00Z',
    });
    expect(JOURNEY_WINDOW).toEqual({
      from: '2026-10-28T02:30:00Z',
      to: '2026-10-30T02:30:00Z',
    });
  });

  it('every stop has a gateway id under MRN-HDPE-, is unique and lies inside its production day', () => {
    const ids = JOURNEY_STOPS.map((s) => s.eventId);
    expect(new Set(ids).size).toBe(ids.length);
    for (const stop of JOURNEY_STOPS) {
      expect(stop.eventId).toMatch(/^MRN-HDPE-[A-Z0-9]+-DT-\d{8}T\d{4}Z$/);
      expect(productionDateOf(stop.start)).toBe(stop.date);
      expect(Date.parse(stop.end)).toBeGreaterThan(Date.parse(stop.start));
      const day = journeyWindowOf(stop.date);
      expect(Date.parse(stop.end)).toBeLessThanOrEqual(Date.parse(day.to));
    }
  });

  it('28 Oct holds the worked stop 19:05–19:40 plant time on EXT1-Main, sent without a reason (the operator codes it)', () => {
    const worked = journeyStop('WORKED');
    expect(worked).toMatchObject({
      date: '2026-10-28',
      unitCode: 'Extruder1',
      equipmentCode: 'EXT1-Main',
      start: '2026-10-28T15:35:00Z',
      end: '2026-10-28T16:10:00Z',
      reasonCode: null,
      scheduleClass: 'unplanned',
    });
    expect(journeyStop('SCREEN').reasonCode).toBe('SCREEN-CHANGE');
    expect(journeyStop('PELLETIZER').unitCode).toBe('Pelletizer1');
    expect(
      minutes(journeyStop('TRIP-A').end, journeyStop('TRIP-B').start),
    ).toBe(0);
  });

  it('29 Oct holds one stop per class: planned GRADE-CHANGE, unplanned ELEC-TRIP and MECH-GEARBOX, and the external one as a DRY1 stop (starvation derived, 7.7e)', () => {
    const day = JOURNEY_STOPS.filter((s) => s.date === '2026-10-29');
    expect(
      day.map((s) => [s.key, s.unitCode, s.reasonCode, s.scheduleClass]),
    ).toEqual([
      ['GRADE', 'Extruder1', 'GRADE-CHANGE', 'planned'],
      ['GEARBOX', 'Extruder1', 'MECH-GEARBOX', 'unplanned'],
      ['DRYER', 'DRY1', 'ELEC-TRIP', 'unplanned'],
      ['TRIP', 'Extruder1', 'ELEC-TRIP', 'unplanned'],
    ]);
    expect(JOURNEY_STOPS.some((s) => s.reasonCode === 'FEED-STARVED')).toBe(
      false,
    );
  });

  it('the declared days pass the identity planned − actual = shortfall and their reason splits add up to the shortfall', () => {
    expect(JOURNEY_PLA['2026-10-29']).toMatchObject({
      planned: 240,
      actual: 208,
      shortfall: 32,
    });
    expect(JOURNEY_PLA['2026-10-29'].split).toEqual([
      { reasonCode: 'MECH-GEARBOX', quantity: 20 },
      { reasonCode: 'FEED-STARVED', quantity: 12 },
    ]);
    expect(JOURNEY_PLA['2026-10-29'].operatorReason).toBe('MECH-GEARBOX');
    for (const date of JOURNEY_DAYS) {
      const pla = JOURNEY_PLA[date];
      expect(pla.planned - pla.actual).toBeCloseTo(pla.shortfall, 9);
      const coded = pla.split.reduce((sum, r) => sum + r.quantity, 0);
      expect(coded).toBeCloseTo(pla.shortfall, 9);
    }
  });

  it('Extruder1 makes nothing during its own stops and the DRY1 stop; the 29 Oct stopped time is 89 min (06:00–06:47, 08:00–08:30, 09:30–09:42)', () => {
    const idle = extruderIdleStops();
    expect(idle.map((s) => s.key)).toContain('DRYER');
    expect(idle.map((s) => s.key)).toContain('PELLETIZER');
    expect(crossCheckMinutes('2026-10-29')).toBe(89);
    expect(crossCheckMinutes('2026-10-29', ['GEARBOX'])).toBe(35);
    expect(crossCheckMinutes('2026-10-28')).toBe(75);
    expect((89 * 28) / 60).toBeCloseTo(41.533, 3);
  });

  it('every reason sent or coded is a commissioning code (in force on 28–29 Oct; the line codes start 31 Oct on the dev plant), SCREEN-CHANGE apart, which is unknown on purpose', () => {
    const library = new Set(
      REASONS.filter((r) => r.parent !== null || r.code !== 'MECHANICAL').map(
        (r) => r.code,
      ),
    );
    const used = [
      ...JOURNEY_STOPS.map((s) => s.reasonCode).filter(
        (c): c is string => c !== null && c !== 'SCREEN-CHANGE',
      ),
      ...Object.values(OPERATOR_CODES),
      WORKED_SOURCE_RECODE,
      ...JOURNEY_DAYS.flatMap((d) =>
        JOURNEY_PLA[d].split.map((r) => r.reasonCode),
      ),
    ];
    used.forEach((code) => expect(library).toContain(code));
    expect(library.has('SCREEN-CHANGE')).toBe(false);
  });
});
