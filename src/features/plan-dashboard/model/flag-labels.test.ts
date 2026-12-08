import { describe, expect, it } from 'vitest';
import { FLAG_LABELS } from './display';

describe('FLAG_LABELS', () => {
  it('7.3b (P08): names a period whose one product has several operating modes and no plan', () => {
    expect(FLAG_LABELS.ambiguous_operating_mode).toBe('Several operating modes and no plan: approve a plan to choose the mode');
  });

  it('7.7b (F05): names a stored buffer without a refill rate', () => {
    expect(FLAG_LABELS.buffer_refill_unknown).toBe('Buffer refill rate not set: each upstream stop gets the full buffer cover');
  });
});
