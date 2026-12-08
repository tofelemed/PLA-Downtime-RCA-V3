import { describe, expect, it } from 'vitest';
import { FLAG_LABELS } from './display';

describe('FLAG_LABELS', () => {
  it('7.3b (P08): names a period whose one product has several operating modes and no plan', () => {
    expect(FLAG_LABELS.ambiguous_operating_mode).toBe('Several operating modes and no plan: approve a plan to choose the mode');
  });
});
