import { ExposureWindow } from './effectiveness';
import {
  ActionBaseline,
  BaselineCorrection,
  BaselineMetric,
  BaselineUsed,
  PostActionObservation,
  realizedDifference,
} from './rca-verification';

const HOURS = (n: number) => String(n * 3600);
/** The record of a result worked out from the counted baseline value (owner, 14 Nov 2026). */
const COUNTED = (value: string): BaselineUsed => ({
  source: 'counted',
  value,
  correctionApprovedAt: null,
});

/** A 30-day history window counted by the server (CA3) with its run-time exposure in seconds. */
const history = (exposureSeconds: string): ExposureWindow => ({
  from: '2027-01-01T00:00:00.000Z',
  to: '2027-01-31T00:00:00.000Z',
  incidents: 6,
  downtimeSeconds: '7200',
  exposureSeconds,
});

/** 6 recurrences (or 7,200 s) over 30 days; `null` run hours = typed before CA3, without a history window. */
const baseline = (
  runHours: number | null,
  metric: BaselineMetric = 'recurrences',
): ActionBaseline => ({
  metric,
  windowDays: 30,
  value: metric === 'recurrences' ? '6' : '7200',
  declared: runHours === null,
  ...(runHours === null ? {} : { window: history(HOURS(runHours)) }),
});

/** A 15-day verification window: 1 recurrence, 1,800 s of downtime. */
const POST: PostActionObservation = {
  windowDays: 15,
  recurrences: 1,
  observedLossSeconds: '1800',
};
const ran = (runHours: number) => ({ exposureSeconds: HOURS(runHours) });
/** A verification window on unit run time with no run time and the given state coverage (decimal string 0–1). */
const knownZero = (coverage: string) => ({
  exposureSeconds: '0',
  exposureBasis: 'unit_run_time' as const,
  coverage,
});

describe('realizedDifference: run-hour exposure (owner, 13 Nov 2026)', () => {
  it('scales the baseline by run hours: 6 in 600 run h before, 300 run h after = 3 expected', () => {
    expect(realizedDifference(baseline(600), POST, ran(300))).toEqual({
      metric: 'recurrences',
      expected: '3',
      observed: '1',
      difference: '2',
      basis: 'run_hours',
      baselineUsed: COUNTED('6'),
    });
  });

  it('same windows, half the run time after the action: half the expected count', () => {
    const full = realizedDifference(baseline(600), POST, ran(300));
    const half = realizedDifference(baseline(600), POST, ran(150));
    expect(half.expected).toBe('1.5');
    expect(Number(half.expected)).toBe(Number(full.expected) / 2);
    expect(half.difference).toBe('0.5');
    expect(half.basis).toBe('run_hours');
  });

  it('differs from calendar days when the unit ran only part of the window', () => {
    // 15 of 30 days would give 3; the unit ran 180 of the 360 h it could have, against a fully run history
    expect(realizedDifference(baseline(720), POST, ran(180))).toMatchObject({
      expected: '1.5',
      basis: 'run_hours',
    });
  });

  it('downtime metric: expected seconds scale by run hours, observed is the loss seconds', () => {
    expect(
      realizedDifference(baseline(600, 'downtime_seconds'), POST, ran(150)),
    ).toEqual({
      metric: 'downtime_seconds',
      expected: '1800',
      observed: '1800',
      difference: '0',
      basis: 'run_hours',
      baselineUsed: COUNTED('7200'),
    });
  });

  it('keeps 8 decimals like the stored figures (1 in 7,772,400 run s, 63,605.916 run s after)', () => {
    const result = realizedDifference(
      {
        metric: 'recurrences',
        windowDays: 90,
        value: '1',
        declared: false,
        window: history('7772400.000000'),
      },
      {
        windowDays: 0.7570129166666667,
        recurrences: 0,
        observedLossSeconds: '0',
      },
      { exposureSeconds: '63605.916000' },
    );
    expect(result).toEqual({
      metric: 'recurrences',
      expected: '0.00818356',
      observed: '0',
      difference: '0.00818356',
      basis: 'run_hours',
      baselineUsed: COUNTED('1'),
    });
  });
});

describe('realizedDifference: known zero run time expects nothing (controller ruling, 13 Nov 2026)', () => {
  it('state data shows the unit never ran in the window: expected 0, on run hours', () => {
    expect(realizedDifference(baseline(600), POST, knownZero('0.98'))).toEqual({
      metric: 'recurrences',
      expected: '0',
      observed: '1',
      difference: '-1',
      basis: 'run_hours',
      baselineUsed: COUNTED('6'),
    });
  });

  it('partial coverage keeps the run-hour figure (the verdict says the evidence is short)', () => {
    expect(
      realizedDifference(baseline(600), POST, knownZero('0.4')),
    ).toMatchObject({ expected: '0', basis: 'run_hours' });
    expect(
      realizedDifference(baseline(600), POST, {
        ...ran(150),
        exposureBasis: 'unit_run_time',
        coverage: '0.5',
      }),
    ).toMatchObject({ expected: '1.5', basis: 'run_hours' });
  });

  it('downtime metric: no run time known in the window expects no downtime', () => {
    expect(
      realizedDifference(
        baseline(600, 'downtime_seconds'),
        POST,
        knownZero('1'),
      ),
    ).toEqual({
      metric: 'downtime_seconds',
      expected: '0',
      observed: '1800',
      difference: '-1800',
      basis: 'run_hours',
      baselineUsed: COUNTED('7200'),
    });
  });

  it('standby basis: the standby log shows the spare never ran, so expected 0', () => {
    expect(
      realizedDifference(baseline(600), POST, {
        exposureSeconds: '0',
        exposureBasis: 'standby_running_time',
      }),
    ).toMatchObject({ expected: '0', basis: 'run_hours' });
  });
});

/** The baseline with a CA3 correction to `value` in the given state (proposed by one person, decided by another). */
const corrected = (
  base: ActionBaseline,
  value: string,
  status: BaselineCorrection['status'],
): ActionBaseline => ({
  ...base,
  correction: {
    value,
    reason: 'one of the six stops was recorded twice',
    status,
    proposedBy: 'proposer',
    proposedAt: '2027-02-01T00:00:00.000Z',
    decidedBy: status === 'pending' ? null : 'approver',
    decidedAt: status === 'pending' ? null : '2027-02-02T00:00:00.000Z',
    note: null,
  },
});

describe('realizedDifference: the approved corrected baseline, like the verdict (owner, 13 Nov 2026)', () => {
  it('an approved correction replaces the counted value: 4 (not 6) in 600 run h, 300 run h after = 2 expected', () => {
    expect(
      realizedDifference(
        corrected(baseline(600), '4', 'approved'),
        POST,
        ran(300),
      ),
    ).toEqual({
      metric: 'recurrences',
      expected: '2',
      observed: '1',
      difference: '1',
      basis: 'run_hours',
      baselineUsed: {
        source: 'corrected',
        value: '4',
        correctionApprovedAt: '2027-02-02T00:00:00.000Z',
      },
    });
  });

  it('downtime metric: the approved corrected seconds are scaled, on calendar days too', () => {
    expect(
      realizedDifference(
        corrected(baseline(600, 'downtime_seconds'), '3600', 'approved'),
        POST,
        ran(150),
      ),
    ).toMatchObject({
      expected: '900',
      difference: '-900',
      basis: 'run_hours',
    });
    expect(
      realizedDifference(corrected(baseline(600), '4', 'approved'), POST, null),
    ).toMatchObject({ expected: '2', basis: 'calendar_days' });
  });

  it('an approved correction to zero expects nothing', () => {
    expect(
      realizedDifference(
        corrected(baseline(600), '0', 'approved'),
        POST,
        ran(300),
      ),
    ).toMatchObject({ expected: '0', difference: '-1' });
  });

  it('no correction keeps the counted value', () => {
    const counted = realizedDifference(baseline(600), POST, ran(300));
    expect(counted.expected).toBe('3');
    expect(
      realizedDifference(
        { ...baseline(600), correction: null },
        POST,
        ran(300),
      ),
    ).toEqual(counted);
  });

  it('a proposed (pending) or rejected correction is ignored, as the verdict ignores it', () => {
    for (const status of ['pending', 'rejected'] as const) {
      expect(
        realizedDifference(
          corrected(baseline(600), '4', status),
          POST,
          ran(300),
        ),
      ).toMatchObject({
        expected: '3',
        difference: '2',
        baselineUsed: COUNTED('6'),
      });
    }
  });
});

describe('realizedDifference: an approved correction stays in force until replaced (owner, 14 Nov 2026)', () => {
  /** Approved 4 is in force; a newer proposal of 2 is pending or was rejected. */
  const keptBeside = (status: 'pending' | 'rejected'): ActionBaseline => ({
    ...corrected(baseline(600), '2', status),
    approvedCorrection: corrected(baseline(600), '4', 'approved').correction,
  });

  it('a newer proposal waiting for a decision leaves the approved 4 in force, and the result records it', () => {
    expect(realizedDifference(keptBeside('pending'), POST, ran(300))).toEqual({
      metric: 'recurrences',
      expected: '2',
      observed: '1',
      difference: '1',
      basis: 'run_hours',
      baselineUsed: {
        source: 'corrected',
        value: '4',
        correctionApprovedAt: '2027-02-02T00:00:00.000Z',
      },
    });
  });

  it('a rejected newer proposal leaves the approved 4 in force', () => {
    expect(
      realizedDifference(keptBeside('rejected'), POST, ran(300)),
    ).toMatchObject({
      expected: '2',
      baselineUsed: { source: 'corrected', value: '4' },
    });
  });

  it('a row stored before 14 Nov 2026 reads its approved `correction` as the one in force', () => {
    const legacy = corrected(baseline(600), '4', 'approved');
    expect(legacy.approvedCorrection).toBeUndefined();
    expect(realizedDifference(legacy, POST, ran(300))).toMatchObject({
      expected: '2',
      baselineUsed: { source: 'corrected', value: '4' },
    });
  });
});

describe('realizedDifference: calendar days as the fallback', () => {
  const CALENDAR = {
    metric: 'recurrences',
    expected: '3',
    observed: '1',
    difference: '2',
    basis: 'calendar_days',
    baselineUsed: COUNTED('6'),
  };

  it('a baseline typed before CA3 has no run-time exposure: scaled by days', () => {
    expect(realizedDifference(baseline(null), POST, ran(150))).toEqual(
      CALENDAR,
    );
  });

  it('no exposure of the verification window: scaled by days', () => {
    expect(realizedDifference(baseline(600), POST)).toEqual(CALENDAR);
    expect(realizedDifference(baseline(600), POST, null)).toEqual(CALENDAR);
  });

  it('an empty or non-numeric exposure counts as missing: scaled by days', () => {
    const blank = { ...baseline(600), window: history('') };
    expect(realizedDifference(blank, POST, ran(150))).toEqual(CALENDAR);
    expect(
      realizedDifference(baseline(600), POST, { exposureSeconds: 'n/a' }),
    ).toEqual(CALENDAR);
  });

  it('zero run time before the action: nothing to scale from, scaled by days', () => {
    expect(realizedDifference(baseline(0), POST, ran(150))).toEqual(CALENDAR);
  });

  it('zero baseline run time: scaled by days even when the window is known not to have run', () => {
    expect(realizedDifference(baseline(0), POST, knownZero('0.98'))).toEqual(
      CALENDAR,
    );
  });

  it('zero run time in a window counted before state coverage (an old window): scaled by days', () => {
    expect(realizedDifference(baseline(600), POST, ran(0))).toEqual(CALENDAR);
    expect(
      realizedDifference(baseline(600), POST, {
        exposureSeconds: '0',
        exposureBasis: 'unit_run_time',
      }),
    ).toEqual(CALENDAR);
  });

  it('zero run time and no state data at all in the window: scaled by days', () => {
    expect(realizedDifference(baseline(600), POST, knownZero('0'))).toEqual(
      CALENDAR,
    );
    expect(
      realizedDifference(baseline(600), POST, {
        ...knownZero('0.98'),
        coverage: null,
      }),
    ).toEqual(CALENDAR);
  });

  it('both exposures zero (a unit without a state mapping): scaled by days', () => {
    const result = realizedDifference(
      { ...baseline(0), windowDays: 14, value: '3' },
      { windowDays: 18, recurrences: 3, observedLossSeconds: '8100' },
      knownZero('0'),
    );
    expect(result).toEqual({
      metric: 'recurrences',
      expected: '3.85714286',
      observed: '3',
      difference: '0.85714286',
      basis: 'calendar_days',
      baselineUsed: COUNTED('3'),
    });
  });
});
