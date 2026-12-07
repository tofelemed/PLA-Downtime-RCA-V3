import {
  isWeighted,
  lossWeightTotal,
  storedReasonWeights,
  uncodedShareOf,
} from './reason-weights';

const HALF = { reasonCodeId: 'r-feed', weight: '0.50000000' };
const SCREEN = { reasonCodeId: 'r-screen', weight: '0.35000000' };

/** Decision 15 (5.14): a PLA message's partial split is a stored list whose weights add up to less than 1. */
describe('stored partial reason splits', () => {
  it('a stored one-entry list with Σ ≤ 1 is read and counts as weighted; Σ > 1 is unreadable', () => {
    expect(storedReasonWeights([HALF])).toEqual([HALF]);
    expect(isWeighted([HALF])).toBe(true);
    expect(
      storedReasonWeights([
        { reasonCodeId: 'a', weight: '0.6' },
        { reasonCodeId: 'b', weight: '0.6' },
      ]),
    ).toBeNull();
  });

  it('one entry of weight 1 is the reason alone, not a split (WR04)', () => {
    const whole = [{ reasonCodeId: 'r-feed', weight: '1' }];
    expect(isWeighted(whole)).toBe(false);
    expect(storedReasonWeights(whole)).toBeNull();
  });

  it('an empty list or an invalid entry is no split', () => {
    expect(storedReasonWeights([])).toBeNull();
    expect(isWeighted([])).toBe(false);
    expect(storedReasonWeights([HALF, { reasonCodeId: 'x' }])).toBeNull();
  });

  it('recovery shares offset the losses: Σ loss − Σ recovery ≤ 1 is readable', () => {
    const declared = [
      { reasonCodeId: 'a', weight: '1.2' },
      { reasonCodeId: 'b', weight: '0.2', recovery: true },
    ];
    expect(storedReasonWeights(declared)).toEqual(declared);
  });

  it('the loss weight total of a partial is Σ its weights (the coded part only)', () => {
    expect(lossWeightTotal([HALF]).toFixed(8)).toBe('0.50000000');
    expect(lossWeightTotal([HALF, SCREEN]).toFixed(8)).toBe('0.85000000');
  });

  it('the uncoded share is 1 − Σ at 8 places, null for a complete split or none', () => {
    expect(uncodedShareOf([HALF, SCREEN])).toBe('0.15000000');
    expect(uncodedShareOf([HALF])).toBe('0.50000000');
    expect(
      uncodedShareOf([HALF, { reasonCodeId: 'r-x', weight: '0.50000000' }]),
    ).toBeNull();
    expect(uncodedShareOf(null)).toBeNull();
  });
});
