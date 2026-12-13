import { useState } from 'react';
import type { PeriodAdjustmentView, PeriodDetailView } from '@/api/v2/types/periods';
import { hasUnsavedChanges, useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { useProposeAdjustment } from '../hooks/use-adjustment-commands';
import { adjustmentBody, emptyAdjustment, validateAdjustment, type AdjustmentErrors, type AdjustmentFormValues } from '../model/adjustment-form';
import { pickErrors, withStepErrors } from '../model/form-steps';

/** What the steps of the adjustment form read and write. */
export interface AdjustmentFormState {
  values: AdjustmentFormValues;
  errors: AdjustmentErrors;
  set: <K extends keyof AdjustmentFormValues>(key: K, value: AdjustmentFormValues[K]) => void;
  /** every keystroke of the change, valid or not, so the unsaved-changes guard sees invalid typing too */
  setQuantityText: (text: string) => void;
}

type Field = keyof AdjustmentFormValues;

/**
 * The adjustment form's values (first product, Good output, Measured), the six checks — per step on Next, all of them on
 * "Propose adjustment" — the unsaved-changes guard (off once proposed) and the proposal itself (page 11; owner P02 step
 * form). `saved` is the proposed adjustment once the server accepted it.
 */
export function useAdjustmentForm(period: PeriodDetailView) {
  const [start] = useState<AdjustmentFormValues>(() => emptyAdjustment(period.slices[0]?.id ?? ''));
  const [values, setValues] = useState<AdjustmentFormValues>(start);
  const [errors, setErrors] = useState<AdjustmentErrors>({});
  const [quantityText, setQuantityText] = useState('');
  const [saved, setSaved] = useState<PeriodAdjustmentView | null>(null);
  const propose = useProposeAdjustment();
  const { confirmLeave } = useUnsavedChangesGuard(hasUnsavedChanges({ ...values, quantityText }, { ...start, quantityText: '' }, [propose.isPending, saved !== null]));
  const set: AdjustmentFormState['set'] = (key, value) => setValues((prev) => ({ ...prev, [key]: value }));
  const checkStep = (fields: readonly Field[]) => {
    const own = pickErrors(validateAdjustment(values), fields);
    setErrors((current) => withStepErrors(current, own, fields));
    return Object.keys(own).length === 0;
  };
  /** Runs every check, then proposes; resolves with the messages found (none when it went to the server). */
  const save = async (): Promise<AdjustmentErrors> => {
    const found = validateAdjustment(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return found;
    const result = await propose.submit(adjustmentBody(values)).catch(() => null);
    if (result) setSaved(result);
    return found;
  };
  const state: AdjustmentFormState = { values, errors, set, setQuantityText };
  return { state, propose, save, saved, checkStep, confirmLeave };
}
