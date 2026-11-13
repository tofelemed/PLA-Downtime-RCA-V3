import { describe, expect, it } from 'vitest';
import { sliceFlagGroups } from './slice-flags';

describe('slice flags on the checks line (page 10 ruling 14)', () => {
  it('leaves out value-carrying flags and the residual-state flags the badge says', () => {
    const groups = sliceFlagGroups(['balanced', 'unaccounted', 'within_tolerance', 'not_computable', 'stops_cross_check:41.53:t', 'declared_shortfall:32', 'declared_loss_chosen:e1']);
    expect(groups).toEqual({ review: [], info: [] });
  });

  it('review flags apart from information flags, in words', () => {
    const groups = sliceFlagGroups(['declared_identity_mismatch', 'capacity_not_applicable', 'baseline_changed', 'transition_overrun', 'overproduction']);
    expect(groups.review).toEqual(['Planned − actual ≠ shortfall (review)', 'Changed since the decision']);
    expect(groups.info).toEqual(['Capacity figures not available (declared basis)', 'Transition ran past its approved standard']);
  });
});
