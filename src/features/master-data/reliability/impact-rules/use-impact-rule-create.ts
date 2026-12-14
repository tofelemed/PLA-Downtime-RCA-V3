import { useState } from 'react';
import { useCreateUnitImpactRule } from '@/api/v2/queries/unit-impact-rules';
import type { UnitImpactRuleView } from '@/api/v2/types/unit-impact';
import { refusalOf } from '@/features/plans-profiles-calendars/model/refusal';
import { emptyImpactRuleForm, impactRuleCreateBody, type ImpactRuleFormValues, validateImpactRuleForm } from './impact-rule-form-model';

/** The fields of each step, in order (Rule · Standby · Why and validity); the Review step has none. */
export const STEP_FIELDS: readonly (readonly string[])[] = [
  ['unitId', 'assetId', 'mode', 'fraction'],
  ['standbyAssetId', 'takeoverSeconds'],
  ['reason', 'effectiveFrom', 'effectiveTo'],
];
/** The step a refusal without a field points at: an overlap is about the validity. */
const VALIDITY_STEP = 2;

/** The step holding the first field the server refused; an overlap opens the validity, anything else the first step. */
export function refusedStepOf(failure: unknown): number {
  const refusal = refusalOf(failure);
  if (!refusal) return 0;
  const fields = Object.keys(refusal.fieldErrors);
  const step = STEP_FIELDS.findIndex((names) => fields.some((field) => names.includes(field)));
  if (step >= 0) return step;
  return refusal.conflicts.length > 0 || refusal.kind === 'conflict' ? VALIDITY_STEP : 0;
}

export interface ImpactRuleCreate {
  values: ImpactRuleFormValues;
  set: <K extends keyof ImpactRuleFormValues>(key: K, value: ImpactRuleFormValues[K]) => void;
  /** the shown message of a field: the check once the field was changed, or the server's refusal */
  errorOf: (field: string) => string | undefined;
  /** the first problem of a step's fields (whether shown or not): why its Next is closed */
  blockedOf: (step: number) => string | null;
  saved: UnitImpactRuleView | null;
  failure: unknown;
  pending: boolean;
  submit: () => Promise<void>;
  /** a fresh empty form for "Add another" (the unit of the list stays preselected) */
  reset: () => void;
  clearFailure: () => void;
}

/** A draft unit impact rule in steps: the same checks and the same create call as the one-page form. */
export function useImpactRuleCreate(initialUnitId: string, timezone: string): ImpactRuleCreate {
  const fresh = () => ({ ...emptyImpactRuleForm(), unitId: initialUnitId });
  const [values, setValues] = useState<ImpactRuleFormValues>(fresh);
  const [touched, setTouched] = useState<ReadonlySet<string>>(() => new Set());
  const [saved, setSaved] = useState<UnitImpactRuleView | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const create = useCreateUnitImpactRule();
  const errors = validateImpactRuleForm(values, timezone);
  const refused = refusalOf(failure)?.fieldErrors ?? {};
  const set = <K extends keyof ImpactRuleFormValues>(key: K, value: ImpactRuleFormValues[K]) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    setTouched((prev) => new Set(prev).add(key === 'percent' ? 'fraction' : key));
  };
  const submit = async () => {
    setFailure(null);
    try {
      setSaved(await create.submit(impactRuleCreateBody(values, timezone)));
    } catch (error) {
      setFailure(error);
    }
  };
  const reset = () => {
    setValues(fresh());
    setTouched(new Set());
    setSaved(null);
    setFailure(null);
  };
  return {
    values,
    set,
    errorOf: (field) => (touched.has(field) ? errors[field] : undefined) ?? refused[field],
    blockedOf: (step) => (STEP_FIELDS[step] ?? []).map((field) => errors[field]).find(Boolean) ?? null,
    saved,
    failure,
    pending: create.isPending,
    submit,
    reset,
    clearFailure: () => setFailure(null),
  };
}
