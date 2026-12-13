import { describe, expect, it } from 'vitest';
import { emptyBudget, validateBudget } from './budget-form';
import { BUDGET_STEPS, stepBlockedReason, stepErrors } from './budget-steps';

const NOW = '2026-11-13T08:00:00.000Z';

describe('New budget steps: validateBudget split by step, rules unchanged', () => {
  it('every finding of validateBudget belongs to exactly one step before Review; Review answers for all', () => {
    const empty = emptyBudget(NOW);
    const all = validateBudget(empty);
    const byStep = BUDGET_STEPS.filter((step) => step !== 'review').map((step) => stepErrors(empty, step));
    expect(Object.assign({}, ...byStep)).toEqual(all);
    expect(stepErrors(empty, 'review')).toEqual(all);
    expect(stepErrors(empty, 'result')).toEqual({});
  });

  it('a step is blocked by its own first finding only', () => {
    const values = { ...emptyBudget(NOW), boundary: 'pellet_outlet' };
    expect(stepBlockedReason(values, 'boundary')).toBeNull();
    expect(stepBlockedReason(values, 'components')).toBe('Every component needs a name and a standard uncertainty.');
    expect(stepBlockedReason(values, 'correlations')).toBeNull();
    expect(stepBlockedReason(values, 'evidence')).toBe('Enter the calibration evidence.');
    expect(stepBlockedReason({ ...values, correlations: [{ a: 0, b: 0, coefficient: '0.5' }] }, 'correlations')).toBe('A correlation links two different components with a coefficient.');
  });
});
