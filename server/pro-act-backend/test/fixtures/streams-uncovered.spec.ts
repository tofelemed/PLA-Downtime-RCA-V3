import { PeriodAccountingInput } from '../../src/domain/accounting/accounting.types';
import { computePeriodAccounting } from '../../src/domain/accounting/period-accounting';
import { Dec } from '../../src/domain/actuals/decimal';
import {
  DAY_WIN,
  eightDp,
  flagsOf,
  HD5502,
  hdpeShift,
} from './support/hdpe-engine';

/**
 * F09 (7.7c): stream time without a recorded run carries no capacity, as before, but the capacity ledger now says so
 * per stream. Extruder1 Day shift (02:30Z–14:30Z, 28 t/h) split into two streams of share 0.5.
 */
const at = (iso: string) => new Date(`2026-11-03T${iso}:00.000Z`);
const ALL_SHIFT = { from: DAY_WIN.start, to: null };

function streamed(
  runs: PeriodAccountingInput['streamRuns'],
  streams: PeriodAccountingInput['streams'],
): PeriodAccountingInput {
  return { ...hdpeShift(), streamRuns: runs, streams };
}

const run = (streamId: string, start: string, end: string | null) => ({
  streamId,
  productId: HD5502,
  share: '0.5',
  start: at(start),
  end: end === null ? null : at(end),
});

const BOTH = [
  { streamId: 'S1', share: '0.5', ...ALL_SHIFT },
  { streamId: 'S2', share: '0.5', ...ALL_SHIFT },
];

const capacityTargetOf = (input: PeriodAccountingInput) => {
  const totals = computePeriodAccounting(input).totals.filter(
    (t) => t.ledger === 'capacity',
  );
  return eightDp(
    totals.reduce((sum, t) => sum.plus(t.capacity ?? 0), new Dec(0)),
  );
};

describe('stream time without a run (7.7c, F09)', () => {
  it('S2 6 h without a run: flag stream_time_without_run:S2:21600; capacity unchanged at 252 t (F09)', () => {
    const input = streamed(
      [run('S1', '02:30', '14:30'), run('S2', '02:30', '08:30')],
      BOTH,
    );
    const r = computePeriodAccounting(input);
    expect(flagsOf(r, 'capacity')).toContain(
      'stream_time_without_run:S2:21600',
    );
    expect(flagsOf(r, 'capacity')).not.toContainEqual(
      expect.stringMatching(/^stream_time_without_run:S1:/),
    );
    expect(capacityTargetOf(input)).toBe('252.00000000');
  });

  it('every stream covered by runs (a still-running one to the window end): no flag', () => {
    const input = streamed(
      [
        run('S1', '02:30', '14:30'),
        run('S2', '01:00', '06:00'),
        run('S2', '06:00', null),
      ],
      BOTH,
    );
    const flags = flagsOf(computePeriodAccounting(input), 'capacity');
    expect(
      flags.filter((f) => f.startsWith('stream_time_without_run')),
    ).toEqual([]);
  });

  it('only the stream version in force counts: S2 approved from 08:30 with no run after it flags 6 h', () => {
    const input = streamed(
      [run('S1', '02:30', '14:30')],
      [BOTH[0], { streamId: 'S2', share: '0.5', from: at('08:30'), to: null }],
    );
    const flags = flagsOf(computePeriodAccounting(input), 'capacity');
    expect(flags).toContain('stream_time_without_run:S2:21600');
  });

  it('without stream versions in the input (no streams configured) nothing is flagged', () => {
    const input = streamed([run('S1', '02:30', '14:30')], undefined);
    const flags = flagsOf(computePeriodAccounting(input), 'capacity');
    expect(
      flags.filter((f) => f.startsWith('stream_time_without_run')),
    ).toEqual([]);
  });
});
