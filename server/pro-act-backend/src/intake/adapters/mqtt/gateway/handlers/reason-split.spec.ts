import { ReasonSplitItem, reasonWeightsOf } from './reason-split';

const q = (reasonCode: string, quantity: number): ReasonSplitItem => ({
  reasonCode,
  quantity,
  share: null,
});
const s = (reasonCode: string, share: number): ReasonSplitItem => ({
  reasonCode,
  quantity: null,
  share,
});
const known: ReadonlyMap<string, string | null> = new Map([
  ['MECH-VIBRATION', 'r-mech'],
  ['SPEED-LOSS', 'r-speed'],
  ['FEED-STARVED', 'r-feed'],
  ['PROC-SCREEN', 'r-screen'],
  ['PROC-KILL', null],
]);

/** The PLA reason split (06 §3.1, P3-6) in 8-decimal fixed point. */
describe('reasonWeightsOf', () => {
  it('sample 1: 11.7 t + 2.9 t of 14.6 t → weights 0.80136986 / 0.19863014', () => {
    expect(
      reasonWeightsOf(
        [q('MECH-VIBRATION', 11.7), q('SPEED-LOSS', 2.9)],
        14.6,
        known,
      ),
    ).toEqual({
      kind: 'weights',
      weights: [
        { reasonCodeId: 'r-mech', weight: '0.80136986' },
        { reasonCodeId: 'r-speed', weight: '0.19863014' },
      ],
    });
  });

  it('sample 2: shares 0.5 + 0.35 leave 0.15 uncoded → partial (P3-6)', () => {
    expect(
      reasonWeightsOf(
        [s('FEED-STARVED', 0.5), s('PROC-SCREEN', 0.35)],
        54,
        known,
      ),
    ).toEqual({ kind: 'partial' });
  });

  it('mixed kinds or a sum above the shortfall is invalid', () => {
    expect(
      reasonWeightsOf(
        [q('MECH-VIBRATION', 11.7), s('SPEED-LOSS', 0.2)],
        14.6,
        known,
      ).kind,
    ).toBe('invalid');
    expect(reasonWeightsOf([q('MECH-VIBRATION', 15)], 14.6, known).kind).toBe(
      'invalid',
    );
  });

  it('decimal sums that binary floats miss are complete: sample 3 (11.7 + 1.1 of 12.8) and shares 0.7 + 0.2 + 0.1', () => {
    expect(
      reasonWeightsOf(
        [q('MECH-VIBRATION', 11.7), q('SPEED-LOSS', 1.1)],
        12.8,
        known,
      ),
    ).toEqual({
      kind: 'weights',
      weights: [
        { reasonCodeId: 'r-mech', weight: '0.91406250' },
        { reasonCodeId: 'r-speed', weight: '0.08593750' },
      ],
    });
    expect(
      reasonWeightsOf(
        [
          s('FEED-STARVED', 0.7),
          s('PROC-SCREEN', 0.2),
          s('MECH-VIBRATION', 0.1),
        ],
        54,
        known,
      ).kind,
    ).toBe('weights');
  });

  it('an unresolved code leaves a complete split partial (the event stays uncoded)', () => {
    expect(
      reasonWeightsOf(
        [q('MECH-VIBRATION', 11.7), q('PROC-KILL', 2.9)],
        14.6,
        known,
      ),
    ).toEqual({ kind: 'partial' });
    expect(reasonWeightsOf([s('NOT-LISTED', 1)], 14.6, known)).toEqual({
      kind: 'partial',
    });
  });

  it('a sum within 1e-8 of the whole is complete; the last weight takes the remainder', () => {
    const result = reasonWeightsOf(
      [
        s('FEED-STARVED', 1 / 3),
        s('PROC-SCREEN', 1 / 3),
        s('SPEED-LOSS', 1 / 3),
      ],
      54,
      known,
    );
    expect(result).toEqual({
      kind: 'weights',
      weights: [
        { reasonCodeId: 'r-feed', weight: '0.33333333' },
        { reasonCodeId: 'r-screen', weight: '0.33333333' },
        { reasonCodeId: 'r-speed', weight: '0.33333334' },
      ],
    });
  });

  it.each([
    [
      'an item with neither quantity nor share',
      [{ reasonCode: 'SPEED-LOSS', quantity: null, share: null }],
    ],
    ['a zero share', [s('SPEED-LOSS', 0)]],
    ['a code listed twice', [s('SPEED-LOSS', 0.5), s('speed-loss', 0.5)]],
    [
      'more than ten reasons',
      Array.from({ length: 11 }, (_, i) => s(`R${i}`, 0.05)),
    ],
  ] as const)('%s is invalid', (_name, split) => {
    expect(reasonWeightsOf(split, 14.6, known).kind).toBe('invalid');
  });

  it('a quantity split of a shortfall that is not positive is invalid; shares are not', () => {
    expect(reasonWeightsOf([q('SPEED-LOSS', 1)], -3, known).kind).toBe(
      'invalid',
    );
    expect(reasonWeightsOf([s('SPEED-LOSS', 1)], 0, known).kind).toBe(
      'weights',
    );
  });

  it('two codes that resolve to the same reason are invalid, also beside an unresolved code', () => {
    const aliased: ReadonlyMap<string, string | null> = new Map([
      ['VIB', 'r-mech'],
      ['MECH-VIBRATION', 'r-mech'],
      ['PROC-KILL', null],
    ]);
    expect(
      reasonWeightsOf([q('VIB', 7.3), q('MECH-VIBRATION', 7.3)], 14.6, aliased)
        .kind,
    ).toBe('invalid');
    expect(
      reasonWeightsOf(
        [q('VIB', 5), q('MECH-VIBRATION', 5), q('PROC-KILL', 4.6)],
        14.6,
        aliased,
      ).kind,
    ).toBe('invalid');
  });

  it('an empty split codes nothing', () => {
    expect(reasonWeightsOf([], 14.6, known)).toEqual({ kind: 'partial' });
  });
});
