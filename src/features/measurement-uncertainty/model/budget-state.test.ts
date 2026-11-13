import { describe, expect, it } from 'vitest';
import { budgetStateOf } from './budget-state';

describe('budget state (page 38 ruling 6, from the server only)', () => {
  it.each([
    [{ state: 'proposed', inForce: false, effectiveTo: null }, 'proposed'],
    [{ state: 'approved', inForce: true, effectiveTo: null }, 'in_force'],
    [{ state: 'approved', inForce: false, effectiveTo: null }, 'approved_future'],
    [{ state: 'approved', inForce: false, effectiveTo: '2026-11-02T10:00:00Z' }, 'ended'],
    [{ state: 'rejected', inForce: false, effectiveTo: null }, 'rejected'],
  ])('%o reads %s', (budget, expected) => {
    expect(budgetStateOf(budget)).toBe(expected);
  });
});
