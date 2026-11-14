import { ExposureWindow } from '../domain/rca/effectiveness';
import {
  ActionBaseline,
  BaselineCorrection,
} from '../domain/rca/rca-verification';
import { postActionResult } from './post-action-result';

const HOURS = (n: number) => String(n * 3600);

const exposure = (
  incidents: number,
  runHours: number,
  from: string,
  to: string,
): ExposureWindow => ({
  from,
  to,
  incidents,
  downtimeSeconds: '0',
  exposureSeconds: HOURS(runHours),
  exposureBasis: 'unit_run_time',
  knownSeconds: HOURS(runHours),
  unknownSeconds: '0',
  coverage: '1',
});

/** 6 same-mode incidents in 600 run hours over the 30 days before the action. */
const COUNTED: ActionBaseline = {
  metric: 'recurrences',
  windowDays: 30,
  value: '6',
  declared: false,
  window: exposure(
    6,
    600,
    '2027-01-01T00:00:00.000Z',
    '2027-01-31T00:00:00.000Z',
  ),
  criteria: {
    requiredReduction: 0.5,
    minExposureHours: 100,
    zeroRepeat: false,
  },
  correction: null,
};

const correction = (
  value: string,
  status: BaselineCorrection['status'],
  decidedAt: string | null,
): BaselineCorrection => ({
  value,
  reason: 'one of the six stops was recorded twice',
  status,
  proposedBy: 'farid',
  proposedAt: '2027-02-01T00:00:00.000Z',
  decidedBy: decidedAt ? 'reza' : null,
  decidedAt,
  note: null,
});

/** The approved 4 is in force while a newer proposal of 2 waits for a decision. */
const KEPT: ActionBaseline = {
  ...COUNTED,
  approvedCorrection: correction('4', 'approved', '2027-02-02T00:00:00.000Z'),
  correction: correction('2', 'pending', null),
};

const WINDOW = {
  from: new Date('2027-02-10T00:00:00.000Z'),
  to: new Date('2027-02-25T00:00:00.000Z'),
};
const POST = exposure(
  1,
  300,
  WINDOW.from.toISOString(),
  WINDOW.to.toISOString(),
);
const NOW = new Date('2027-02-26T00:00:00.000Z');

describe('postActionResult: the verdict and the realized difference read the approved correction (owner, 14 Nov 2026)', () => {
  it('a pending proposal beside the approved 4: both results use 4 and record it', () => {
    const stored = postActionResult({
      baseline: KEPT,
      exposure: POST,
      window: WINDOW,
      now: NOW,
    });
    const used = {
      source: 'corrected',
      value: '4',
      correctionApprovedAt: '2027-02-02T00:00:00.000Z',
    };
    // 4 in 600 run h before, 300 run h after: 2 expected, 1 observed
    expect(stored.realized).toMatchObject({
      expected: '2',
      observed: '1',
      difference: '1',
      basis: 'run_hours',
      baselineUsed: used,
    });
    // 4 / 600 h = 6.6667 per 1,000 run h before, 1 / 300 h = 3.3333 after
    expect(stored.effectiveness).toMatchObject({
      baselineRate: '6.6667',
      postRate: '3.3333',
      verdict: 'effective',
      baselineUsed: used,
    });
  });

  it('without an approved correction both results use the counted 6 and say so', () => {
    const stored = postActionResult({
      baseline: { ...COUNTED, correction: correction('2', 'pending', null) },
      exposure: POST,
      window: WINDOW,
      now: NOW,
    });
    const used = { source: 'counted', value: '6', correctionApprovedAt: null };
    expect(stored.realized).toMatchObject({
      expected: '3',
      baselineUsed: used,
    });
    expect(stored.effectiveness).toMatchObject({
      baselineRate: '10',
      baselineUsed: used,
    });
  });

  it('stores the observation, the window and the evaluation time beside the results', () => {
    const stored = postActionResult({
      baseline: KEPT,
      exposure: POST,
      window: WINDOW,
      now: NOW,
    });
    expect(stored).toMatchObject({
      windowDays: 15,
      recurrences: 1,
      observedLossSeconds: '0',
      from: '2027-02-10T00:00:00.000Z',
      to: '2027-02-25T00:00:00.000Z',
      evaluatedAt: '2027-02-26T00:00:00.000Z',
      exposure: POST,
    });
  });

  it('a baseline typed before CA3 gets no verdict; the realized difference still records its baseline', () => {
    const typed: ActionBaseline = {
      metric: 'recurrences',
      windowDays: 30,
      value: '6',
      declared: true,
    };
    const stored = postActionResult({
      baseline: typed,
      exposure: POST,
      window: WINDOW,
      now: NOW,
    });
    expect(stored.effectiveness).toBeUndefined();
    expect(stored.realized.baselineUsed).toEqual({
      source: 'counted',
      value: '6',
      correctionApprovedAt: null,
    });
  });
});
