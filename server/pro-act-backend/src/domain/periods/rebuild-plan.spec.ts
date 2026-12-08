import type { DesiredPeriod } from './period-builder';
import { CurrentPeriod, planRebuild } from './rebuild-plan';

const at = (iso: string) => new Date(iso);

function current(
  id: string,
  localDate: string,
  start: string,
  end: string,
  grain: CurrentPeriod['grain'] = 'shift',
): CurrentPeriod {
  return {
    id,
    localDate,
    grain,
    utcStart: at(start),
    utcEnd: at(end),
    isExcluded: false,
    exclusionKind: null,
  };
}

function desired(
  localDate: string,
  start: string,
  end: string,
  grain: DesiredPeriod['grain'] = 'shift',
): DesiredPeriod {
  return {
    unitId: 'u1',
    localDate,
    grain,
    shiftName: grain === 'shift' ? 'Day' : null,
    shiftInstanceId: grain === 'shift' ? `si-${start}` : null,
    calendarVersionId: 'cv',
    utcStart: at(start),
    utcEnd: at(end),
    isExcluded: false,
    exclusionKind: null,
  };
}

/** HDPE-TRAIN (Asia/Tehran, day start 06:00 = 02:30Z): periods of 2–4 Nov 2026. Test data only. */
const NOV2 = [
  current('p2a', '2026-11-02', '2026-11-02T02:30:00Z', '2026-11-02T14:30:00Z'),
  current('p2b', '2026-11-02', '2026-11-02T14:30:00Z', '2026-11-03T02:30:00Z'),
];
const NOV3 = [
  current('p3a', '2026-11-03', '2026-11-03T02:30:00Z', '2026-11-03T14:30:00Z'),
  current('p3b', '2026-11-03', '2026-11-03T14:30:00Z', '2026-11-04T02:30:00Z'),
];

describe('planRebuild (P4 4.5, A19)', () => {
  it('shift → day on one date retires both shift periods and inserts one day period; equal dates stay', () => {
    const plan = planRebuild({
      dates: ['2026-11-02', '2026-11-03'],
      kept: new Set(),
      current: [...NOV2, ...NOV3],
      desired: [
        desired('2026-11-02', '2026-11-02T02:30:00Z', '2026-11-02T14:30:00Z'),
        desired('2026-11-02', '2026-11-02T14:30:00Z', '2026-11-03T02:30:00Z'),
        desired(
          '2026-11-03',
          '2026-11-03T02:30:00Z',
          '2026-11-04T02:30:00Z',
          'day',
        ),
      ],
    });
    expect(plan.rebuilt).toHaveLength(1);
    expect(plan.rebuilt[0].retire.map((p) => p.id)).toEqual(['p3a', 'p3b']);
    expect(plan.rebuilt[0].insert.map((p) => p.grain)).toEqual(['day']);
    expect(plan.boundaryChanges).toEqual([]);
  });

  it('a day start moved later leaves a gap after a kept date', () => {
    const plan = planRebuild({
      dates: ['2026-11-02', '2026-11-03'],
      kept: new Set(['2026-11-02']),
      current: [...NOV2, ...NOV3],
      desired: [
        desired('2026-11-03', '2026-11-03T03:30:00Z', '2026-11-03T15:30:00Z'),
        desired('2026-11-03', '2026-11-03T15:30:00Z', '2026-11-04T03:30:00Z'),
      ],
    });
    expect(plan.rebuilt.map((d) => d.localDate)).toEqual(['2026-11-03']);
    expect(plan.boundaryChanges).toEqual([
      { localDate: '2026-11-03', kind: 'gap', seconds: 3600 },
    ]);
  });

  it('a day start moved earlier clips the rebuilt neighbour of a kept date instead of overlapping it', () => {
    const plan = planRebuild({
      dates: ['2026-11-02', '2026-11-03'],
      kept: new Set(['2026-11-02']),
      current: [...NOV2, ...NOV3],
      desired: [
        desired('2026-11-03', '2026-11-03T01:30:00Z', '2026-11-03T13:30:00Z'),
        desired('2026-11-03', '2026-11-03T13:30:00Z', '2026-11-04T01:30:00Z'),
      ],
    });
    expect(plan.rebuilt[0].insert[0].utcStart).toEqual(
      at('2026-11-03T02:30:00Z'),
    );
    expect(plan.boundaryChanges).toEqual([
      { localDate: '2026-11-03', kind: 'clipped', seconds: 3600 },
    ]);
  });

  it('a staying period after a rebuilt date trims its end (a date outside the range stays)', () => {
    const plan = planRebuild({
      dates: ['2026-11-02'],
      kept: new Set(),
      current: [...NOV2, ...NOV3],
      desired: [
        desired(
          '2026-11-02',
          '2026-11-02T02:30:00Z',
          '2026-11-03T03:30:00Z',
          'day',
        ),
      ],
    });
    expect(plan.rebuilt[0].insert[0].utcEnd).toEqual(
      at('2026-11-03T02:30:00Z'),
    );
    expect(plan.boundaryChanges).toEqual([
      { localDate: '2026-11-02', kind: 'clipped', seconds: 3600 },
    ]);
  });

  it('5.9 (T04): a removed holiday rebuilds the date — the comparison key holds the exclusion', () => {
    const holiday = NOV3.map((p) => ({
      ...p,
      isExcluded: true,
      exclusionKind: 'holiday',
    }));
    const plan = planRebuild({
      dates: ['2026-11-03'],
      kept: new Set(),
      current: [...NOV2, ...holiday],
      desired: [
        desired('2026-11-03', '2026-11-03T02:30:00Z', '2026-11-03T14:30:00Z'),
        desired('2026-11-03', '2026-11-03T14:30:00Z', '2026-11-04T02:30:00Z'),
      ],
    });
    expect(plan.rebuilt.map((d) => d.localDate)).toEqual(['2026-11-03']);
    expect(plan.rebuilt[0].retire.map((p) => p.id)).toEqual(['p3a', 'p3b']);
  });
});
