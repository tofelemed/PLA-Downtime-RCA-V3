import { describe, expect, it } from 'vitest';
import { priorityLabel } from './rca-labels';

/** Page 18 ruling 11, R-1: an empty priority is absent, never "Medium" (rca-sme invariant 16). */
describe('priorityLabel', () => {
  it('reads "Not set" for no priority', () => {
    expect(priorityLabel(null)).toBe('Not set');
    expect(priorityLabel('')).toBe('Not set');
  });

  it('keeps a set priority as it is', () => {
    expect(priorityLabel('High')).toBe('High');
    expect(priorityLabel('Critical')).toBe('Critical');
  });
});
