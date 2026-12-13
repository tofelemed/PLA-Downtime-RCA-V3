import type { FieldErrors } from './profile-form';

/** The steps of the plan form (owner 13 Dec 2026): the plan and its window, the targets, the products, the review. */
export type PlanStepKey = 'plan' | 'targets' | 'products' | 'review';

/** The fields in screen order: a step's first missing field names why its Next is closed. */
const FIELD_ORDER = ['name', 'unitId', 'scenarioId', 'validFrom', 'validTo', 'basis', 'distribution', 'slices', 'headerTarget', 'manualTargets', 'changeReason'];

const PLAN_FIELDS = new Set(['name', 'unitId', 'scenarioId', 'validFrom', 'validTo']);
const TARGET_FIELDS = new Set(['basis', 'distribution']);

/** The top field of an error key (`slices.0.productId` → `slices`). */
const fieldOf = (key: string) => key.split('.')[0];

/**
 * The step a field's error belongs to. The plan target sits with the products: "a plan target or a target on every
 * product" is decided only once the products are entered. Anything unknown stops the save on the review.
 */
export function stepOfField(key: string): PlanStepKey {
  const field = fieldOf(key);
  if (PLAN_FIELDS.has(field)) return 'plan';
  if (TARGET_FIELDS.has(field)) return 'targets';
  if (field === 'slices' || field === 'manualTargets' || field === 'headerTarget') return 'products';
  return 'review';
}

const rank = (key: string) => {
  const at = FIELD_ORDER.indexOf(fieldOf(key));
  return at === -1 ? FIELD_ORDER.length : at;
};

/** Why the step's Next (or the save on the review) is closed: its first field error as a sentence; null when complete. */
export function stepBlockedReason(errors: FieldErrors, step: PlanStepKey): string | null {
  const keys = Object.keys(errors).filter((key) => stepOfField(key) === step && errors[key]);
  if (keys.length === 0) return null;
  const first = [...keys].sort((a, b) => rank(a) - rank(b))[0];
  const message = errors[first];
  return /[.!?]$/.test(message) ? message : `${message}.`;
}
