import type { LossAccountingDraftBody, LossAccountingPolicyView, LossBasis, LossTargetSource } from '@/api/v2/types/loss-accounting';

/** What the loss accounting form holds while typing (numbers as text, the product as an id or ''). */
export interface LossAccountingFormValues {
  lossBasis: LossBasis;
  targetSource: LossTargetSource;
  /** '' = no accounting product */
  accountingProductId: string;
  stopsCrossCheck: boolean;
  identityTolerance: string;
}

export type LossAccountingFormErrors = Partial<Record<'identityTolerance', string>>;

export const BASIS_OPTIONS = [
  { value: 'computed', label: 'Computed from measurements and stops' },
  { value: 'declared', label: 'Declared by the OT production loss event' },
];
export const TARGET_OPTIONS = [
  { value: 'plan', label: 'Traverse Forge plan' },
  { value: 'declared', label: 'OT planned figure' },
];

/**
 * Where a first draft starts when the plant has no version at all: the seeded default
 * (`contracts/policies/defaults/loss_accounting.default.json`, the server's `LOSS_ACCOUNTING_DEFAULT` base of a draft).
 */
export const LOSS_ACCOUNTING_SEED_DEFAULT: LossAccountingPolicyView = {
  lossBasis: 'computed',
  targetSource: 'plan',
  accountingProductId: null,
  stopsCrossCheck: true,
  identityTolerance: 0,
};

/** The form as it opens: the version in force. */
export function initialLossAccountingForm(policy: LossAccountingPolicyView): LossAccountingFormValues {
  return {
    lossBasis: policy.lossBasis,
    targetSource: policy.targetSource,
    accountingProductId: policy.accountingProductId ?? '',
    stopsCrossCheck: policy.stopsCrossCheck,
    identityTolerance: String(policy.identityTolerance),
  };
}

/** Choosing Declared starts from the declared target; choosing Computed from the plan. */
export function withLossBasis(values: LossAccountingFormValues, lossBasis: LossBasis): LossAccountingFormValues {
  return { ...values, lossBasis, targetSource: lossBasis === 'declared' ? 'declared' : 'plan' };
}

/** What the typed values get wrong; the server still has the final word. */
export function lossAccountingErrors(values: LossAccountingFormValues): LossAccountingFormErrors {
  const errors: LossAccountingFormErrors = {};
  if (values.lossBasis !== 'declared') return errors;
  const tolerance = Number(values.identityTolerance);
  if (values.identityTolerance.trim() === '' || !Number.isFinite(tolerance) || tolerance < 0) errors.identityTolerance = 'Give a number, 0 or more';
  return errors;
}

/**
 * The POST body: exactly the DTO's keys; the declared-only fields keep the version in force when computed.
 * Drafts are plant-wide (no `unitId`): the server makes a unit declared only where its PLA cadence row applies.
 */
export function lossAccountingBody(values: LossAccountingFormValues, base: LossAccountingPolicyView): LossAccountingDraftBody {
  const declared = values.lossBasis === 'declared';
  return {
    lossBasis: values.lossBasis,
    targetSource: declared ? values.targetSource : 'plan',
    accountingProductId: declared && values.accountingProductId ? values.accountingProductId : null,
    stopsCrossCheck: declared ? values.stopsCrossCheck : base.stopsCrossCheck,
    identityTolerance: declared ? Number(values.identityTolerance) : base.identityTolerance,
  };
}

const BASIS_WORDS: Readonly<Record<LossBasis, string>> = {
  computed: 'computed from measurements and stops',
  declared: 'declared by the OT production loss event',
};
const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** "Declared by the OT production loss event" or "Computed from measurements and stops". */
export function basisLabel(policy: Pick<LossAccountingPolicyView, 'lossBasis'>): string {
  return capitalized(BASIS_WORDS[policy.lossBasis]);
}

/** "OT planned figure" or "Traverse Forge plan". */
export function targetLabel(policy: Pick<LossAccountingPolicyView, 'targetSource'>): string {
  return policy.targetSource === 'declared' ? 'OT planned figure' : 'Traverse Forge plan';
}

/** Declared applies only to units with a PLA cadence row (P4); the cadence also sets their shift or day periods. */
const DECLARED_SCOPE = 'on units with a PLA cadence';

/**
 * One line for a version, e.g. "Declared by the OT production loss event on units with a PLA cadence · target: OT
 * planned figure · product: HD5502", or "Computed from measurements and stops".
 */
export function lossAccountingSummary(policy: LossAccountingPolicyView, productName?: string): string {
  if (policy.lossBasis !== 'declared') return basisLabel(policy);
  const parts = [`${basisLabel(policy)} ${DECLARED_SCOPE}`, `target: ${targetLabel(policy)}`];
  if (productName) parts.push(`product: ${productName}`);
  return parts.join(' · ');
}
