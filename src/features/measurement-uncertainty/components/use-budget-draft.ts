import { useState } from 'react';
import { useProposeUncertaintyBudget, useUncertaintyPreview } from '@/api/v2/queries/uncertainty-budgets';
import { hasUnsavedChanges } from '@/features/ux-kit/use-unsaved-changes-guard';
import { budgetBody, emptyBudget, validateBudget, type BudgetFormValues } from '../model/budget-form';

export type BudgetSetter = <K extends keyof BudgetFormValues>(key: K, value: BudgetFormValues[K]) => void;

export interface BudgetDraft {
  values: BudgetFormValues;
  set: BudgetSetter;
  preview: ReturnType<typeof useUncertaintyPreview>;
  propose: ReturnType<typeof useProposeUncertaintyBudget>;
  /** typed values not yet proposed (the leave guard asks first) */
  dirty: boolean;
  /** the proposed budget's id, once saved */
  savedId: string | null;
  submit: () => Promise<void>;
}

/**
 * The New budget draft (SME E4): the values, the server's preview (reset when the maths inputs change, so a stale
 * result never shows) and the proposal. The browser computes nothing; `validateBudget` checks the request shape only.
 */
export function useBudgetDraft(unitId: string): BudgetDraft {
  const [initial] = useState<BudgetFormValues>(() => emptyBudget(new Date().toISOString()));
  const [values, setValues] = useState<BudgetFormValues>(initial);
  const [savedId, setSavedId] = useState<string | null>(null);
  const preview = useUncertaintyPreview();
  const propose = useProposeUncertaintyBudget();
  const set: BudgetSetter = (key, value) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    if (key === 'components' || key === 'correlations' || key === 'coverageFactor') preview.reset();
  };
  const submit = async () => {
    if (Object.keys(validateBudget(values)).length > 0) return;
    const saved = await propose.submit(budgetBody(values, unitId)).catch(() => null);
    if (saved) setSavedId(saved.id);
  };
  const dirty = savedId === null && hasUnsavedChanges(values, initial, [propose.isPending]);
  return { values, set, preview, propose, dirty, savedId, submit };
}
