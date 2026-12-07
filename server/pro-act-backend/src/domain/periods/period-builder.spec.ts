import { grainOn } from '../cadence/unit-cadence';
import {
  DAY_4NOV,
  EXCLUSION_3NOV,
  EXT1_CADENCE,
  hdpePieces,
  newYorkPieces,
} from '../../../test/fixtures/cadence/hdpe-cadence';
import { buildPeriods } from './period-builder';

const seconds = (p: { utcStart: Date; utcEnd: Date }) =>
  (p.utcEnd.getTime() - p.utcStart.getTime()) / 1000;

/** P4 4.4 (D-P4-4, T01, T03): one period per shift or per operational day from the unchanged calendar. */
describe('buildPeriods', () => {
  it('day grain: one period from the first shift start to the last shift end of the date', () => {
    const [day] = buildPeriods(hdpePieces('ext1', '2026-11-04'), () => 'day');
    expect(day).toMatchObject({
      localDate: '2026-11-04',
      grain: 'day',
      shiftName: null,
      shiftInstanceId: null,
      isExcluded: false,
      utcStart: new Date(DAY_4NOV.start),
      utcEnd: new Date(DAY_4NOV.end),
    });
  });

  it('a partial exclusion keeps one day period and one Day-shift period (T03)', () => {
    const pieces = hdpePieces('ext1', '2026-11-03', {
      excluded: EXCLUSION_3NOV,
    });
    expect(pieces).toHaveLength(4);
    expect(buildPeriods(pieces, () => 'day')).toHaveLength(1);
    const shifts = buildPeriods(pieces, () => 'shift');
    expect(
      shifts.map((p) => [
        p.shiftName,
        p.utcStart.toISOString(),
        p.utcEnd.toISOString(),
        p.isExcluded,
      ]),
    ).toEqual([
      ['Day', '2026-11-03T02:30:00.000Z', '2026-11-03T14:30:00.000Z', false],
      ['Night', '2026-11-03T14:30:00.000Z', '2026-11-04T02:30:00.000Z', false],
    ]);
    expect(shifts[0].shiftInstanceId).toBe(pieces[0].id);
  });

  it('R1: New York day periods are 25 h on 31 Oct 2026 and 23 h on 13 Mar 2027 and touch their neighbours', () => {
    const days = buildPeriods(
      newYorkPieces('u', '2026-10-30', '2026-11-02'),
      () => 'day',
    );
    expect(days.map((p) => [p.localDate, seconds(p)])).toContainEqual([
      '2026-10-31',
      90000,
    ]);
    expect(
      days.find((p) => p.localDate === '2026-10-31')?.utcStart.toISOString(),
    ).toBe('2026-10-31T10:00:00.000Z');
    days.slice(1).forEach((p, i) => expect(p.utcStart).toEqual(days[i].utcEnd));
    const spring = buildPeriods(
      newYorkPieces('u', '2027-03-13', '2027-03-14'),
      () => 'day',
    )[0];
    expect([
      spring.utcStart.toISOString(),
      spring.utcEnd.toISOString(),
    ]).toEqual(['2027-03-13T11:00:00.000Z', '2027-03-14T10:00:00.000Z']);
  });

  it('a date excluded in full is one excluded day period; grain follows the cadence date by date', () => {
    expect(
      buildPeriods(
        hdpePieces('ext1', '2026-11-04', { excluded: DAY_4NOV }),
        () => 'day',
      ),
    ).toEqual([
      expect.objectContaining({
        grain: 'day',
        isExcluded: true,
        exclusionKind: 'planned_shutdown',
      }),
    ]);
    const grainOf = (_u: string, d: string) => grainOn(EXT1_CADENCE, 'ext1', d);
    const built = buildPeriods(
      [
        ...hdpePieces('ext1', '2026-11-05'),
        ...hdpePieces('ext1', '2026-11-03'),
        ...hdpePieces('ext1', '2026-11-04'),
      ],
      grainOf,
    );
    expect(
      built.map((p) => `${p.localDate}:${p.grain}:${p.shiftName ?? '-'}`),
    ).toEqual([
      '2026-11-03:shift:Day',
      '2026-11-03:shift:Night',
      '2026-11-04:day:-',
      '2026-11-05:shift:Day',
      '2026-11-05:shift:Night',
    ]);
  });

  it('periods of several units are sorted by unit, then start', () => {
    const built = buildPeriods(
      [...hdpePieces('u2', '2026-11-03'), ...hdpePieces('u1', '2026-11-03')],
      () => 'day',
    );
    expect(built.map((p) => p.unitId)).toEqual(['u1', 'u2']);
  });
});
