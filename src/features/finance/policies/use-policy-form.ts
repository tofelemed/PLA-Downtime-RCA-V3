import { useMemo, useState } from 'react';
import { useCreateValuationPolicy } from '@/api/v2/queries/valuation';
import type { DefaultBasis, ValuationPolicyView } from '@/api/v2/types/valuation';
import { hasUnsavedChanges, useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { serverFieldErrors, type FieldErrors } from '../model/field-errors';
import { POLICY_FIELD_VOCABULARY } from '../model/policy-field-vocabulary';
import { policyCreateBody, policyFormOf, validatePolicyForm, type PolicyFormValues } from '../model/policy-form';

/** The fields of each step, in step order (the Review step has none): a client or server problem leads back to its step. */
export const POLICY_STEP_FIELDS: readonly (readonly string[])[] = [
  ['defaultBasis', 'timeBasisRule', 'independentImpactCodeIds', 'reportingCurrencies'],
  ['demandRule', 'defaultQualityDisposition', 'qualityDispositions', 'manualLineHours'],
  ['effectiveFrom', 'backdateEffectiveFrom', 'backdateReason', 'restateApproved', 'notes'],
];

/** The first step holding one of the fields, else the first step. */
export function stepOfFields(fields: readonly string[]): number {
  const index = POLICY_STEP_FIELDS.findIndex((keys) => keys.some((key) => fields.includes(key)));
  return index < 0 ? 0 : index;
}

/**
 * A new valuation policy version's state: the values, the client problems of one step at a time, the save and its
 * result. The checks and the body are those of the one-page form before (page 55); the server decides the rest.
 */
export function usePolicyForm(source: ValuationPolicyView | null, freshBasis: DefaultBasis | null) {
  const initial = useMemo(() => policyFormOf(source, freshBasis), [source, freshBasis]);
  const [values, setValues] = useState<PolicyFormValues>(initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saved, setSaved] = useState<ValuationPolicyView | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  // the refusal screen; closing it keeps the refused fields' messages on their inputs
  const [refusalShown, setRefusalShown] = useState(false);
  const create = useCreateValuationPolicy();
  useUnsavedChangesGuard(hasUnsavedChanges(values, initial, [create.isPending, saved !== null]));
  const set = <K extends keyof PolicyFormValues>(key: K, value: PolicyFormValues[K]) => setValues((prev) => ({ ...prev, [key]: value }));
  const serverErrors = serverFieldErrors(failure, POLICY_FIELD_VOCABULARY);
  const fieldError = (key: string): string | undefined => errors[key] ?? serverErrors[key];
  /** Checks the fields of `step`; true when none has a problem. */
  const checkStep = (step: number) => {
    const keys = POLICY_STEP_FIELDS[step] ?? [];
    const found = Object.fromEntries(Object.entries(validatePolicyForm(values)).filter(([key]) => keys.includes(key)));
    setErrors(found);
    return Object.keys(found).length === 0;
  };
  /** Before the save: the first step with a client problem (shown on its fields), or null. */
  const firstInvalidStep = (): number | null => {
    const found = validatePolicyForm(values);
    if (Object.keys(found).length === 0) return null;
    setErrors(found);
    return stepOfFields(Object.keys(found));
  };
  const save = () => {
    setFailure(null);
    create.submit(policyCreateBody(values)).then(setSaved, (error: unknown) => {
      setFailure(error);
      setRefusalShown(true);
    });
  };
  return { values, set, errors, serverErrors, fieldError, checkStep, save, saved, failure, refusalShown, firstInvalidStep, closeRefusal: () => setRefusalShown(false), create };
}

export type PolicyFormState = ReturnType<typeof usePolicyForm>;
