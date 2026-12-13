import { validateBudget, type BudgetErrors, type BudgetFormValues } from './budget-form';

/** The steps of "New budget" (owner 13 Dec 2026), in order. */
export const BUDGET_STEPS = ['boundary', 'components', 'correlations', 'result', 'evidence', 'review'] as const;

export type BudgetStepKey = (typeof BUDGET_STEPS)[number];

export const BUDGET_STEP_LABELS: Readonly<Record<BudgetStepKey, string>> = {
  boundary: 'Boundary',
  components: 'Components',
  correlations: 'Correlations (optional)',
  result: 'Result',
  evidence: 'Evidence & dates',
  review: 'Review',
};

/** The fields each step owns; the Result step owns none (Compute is optional), the Review step answers for all. */
const STEP_FIELDS: Readonly<Record<Exclude<BudgetStepKey, 'review'>, readonly (keyof BudgetFormValues)[]>> = {
  boundary: ['boundary', 'uom', 'coverageFactor'],
  components: ['components'],
  correlations: ['correlations'],
  result: [],
  evidence: ['calibrationRef', 'evidenceRef', 'effectiveFrom', 'reviewDueAt', 'notes'],
};

/** `validateBudget`'s findings split by step: the same rules and words, only grouped. */
export function stepErrors(values: BudgetFormValues, step: BudgetStepKey): BudgetErrors {
  const all = validateBudget(values);
  if (step === 'review') return all;
  return Object.fromEntries(STEP_FIELDS[step].flatMap((key) => (all[key] ? [[key, all[key]]] : [])));
}

/** Why the step's Next (or "Propose budget" on Review) is closed: its first finding, ending in a full stop; null when complete. */
export function stepBlockedReason(values: BudgetFormValues, step: BudgetStepKey): string | null {
  const first = Object.values(stepErrors(values, step))[0];
  return first ? `${first}.` : null;
}
