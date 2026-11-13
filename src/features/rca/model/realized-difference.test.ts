import { describe, expect, it } from 'vitest';
import { realizedDirection, realizedWords } from './realized-difference';

/**
 * One rule for the realised difference everywhere (controller ruling F3b): the server's figure is expected − observed,
 * the word carries the direction, and the number shown is its magnitude as sent (no arithmetic).
 */
describe('realizedDirection', () => {
  it('a positive figure is better than expected, its text kept as sent', () => {
    expect(realizedDirection('0.0111')).toEqual({ direction: 'better', magnitude: '0.0111' });
    expect(realizedDirection('+3')).toEqual({ direction: 'better', magnitude: '3' });
  });

  it('a leading minus is worse than expected, and the minus is dropped from the magnitude', () => {
    expect(realizedDirection('-0.5')).toEqual({ direction: 'worse', magnitude: '0.5' });
    expect(realizedDirection(' -3900 ')).toEqual({ direction: 'worse', magnitude: '3900' });
  });

  it('an all-zero figure, signed or not, is as expected', () => {
    for (const zero of ['0', '0.00000000', '-0', '.0']) expect(realizedDirection(zero).direction).toBe('same');
  });
});

describe('realizedWords', () => {
  it('recurrences read fewer or more; downtime reads less or more', () => {
    expect(realizedWords('recurrences', 'better')).toBe('fewer recurrences than expected');
    expect(realizedWords('recurrences', 'worse')).toBe('more recurrences than expected');
    expect(realizedWords('downtime_seconds', 'better')).toBe('less downtime than expected');
    expect(realizedWords('downtime_seconds', 'worse')).toBe('more downtime than expected');
  });

  it('an unknown metric still names the direction without a code name', () => {
    expect(realizedWords('mystery_metric', 'better')).toBe('better than expected');
    expect(realizedWords('mystery_metric', 'worse')).toBe('worse than expected');
  });
});
