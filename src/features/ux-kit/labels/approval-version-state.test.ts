import { describe, expect, it } from 'vitest';
import { APPROVAL_VERSION_TONES, approvalVersionStateOf } from './approval-version-state';

describe('approvalVersionStateOf (pages 38, 57, 58)', () => {
  const cases: Array<[string, { state: string; inForce: boolean; effectiveTo: string | null }, string, string]> = [
    ['draft', { state: 'draft', inForce: false, effectiveTo: null }, 'waiting', 'info'],
    ['proposed', { state: 'proposed', inForce: false, effectiveTo: null }, 'waiting', 'info'],
    ['approved, in force', { state: 'approved', inForce: true, effectiveTo: null }, 'in_force', 'success'],
    ['approved, in force with an end', { state: 'approved', inForce: true, effectiveTo: '2027-01-01T00:00:00Z' }, 'in_force', 'success'],
    ['approved, not yet in force', { state: 'approved', inForce: false, effectiveTo: null }, 'approved_future', 'info'],
    ['approved, ended', { state: 'approved', inForce: false, effectiveTo: '2026-10-01T00:00:00Z' }, 'ended', 'neutral'],
    ['rejected', { state: 'rejected', inForce: false, effectiveTo: null }, 'rejected', 'neutral'],
    ['retired', { state: 'retired', inForce: false, effectiveTo: null }, 'retired', 'neutral'],
  ];

  it.each(cases)('%s', (_name, facts, state, tone) => {
    const result = approvalVersionStateOf(facts);
    expect(result).toBe(state);
    expect(APPROVAL_VERSION_TONES[result]).toBe(tone);
  });
});
