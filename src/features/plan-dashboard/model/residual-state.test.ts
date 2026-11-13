import { describe, expect, it } from 'vitest';
import { residualStateOf } from './residual-state';

const ORDER = ['conflict', 'over_accounted', 'unaccounted', 'within_tolerance', 'balanced', 'overproduction', 'not_computable'] as const;

describe('the residual state of a slice from its flags (page 10 ruling 14, the grid words)', () => {
  it('takes the first state flag in the priority order, over every combination', () => {
    for (let mask = 1; mask < 1 << ORDER.length; mask += 1) {
      const flags = ORDER.filter((_, index) => mask & (1 << index));
      expect(residualStateOf([...flags].reverse()), flags.join(',')).toBe(flags[0]);
    }
  });

  it('is null without a state flag; other flags do not count', () => {
    expect(residualStateOf([])).toBeNull();
    expect(residualStateOf(['capacity_not_applicable', 'stops_cross_check:41.53:t'])).toBeNull();
    expect(residualStateOf(['no_target', 'balanced'])).toBe('balanced');
  });
});
