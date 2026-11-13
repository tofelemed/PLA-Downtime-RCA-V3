import { useState } from 'react';
import type { PeriodAdjustmentView, PeriodDetailView } from '@/api/v2/types/periods';
import { hasUnsavedChanges, useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { useProposeAdjustment } from '../hooks/use-adjustment-commands';
import { adjustmentBody, emptyAdjustment, validateAdjustment, type AdjustmentErrors, type AdjustmentFormValues } from '../model/adjustment-form';

/** What the parts of the adjustment form read and write. */
export interface AdjustmentFormState {
  values: AdjustmentFormValues;
  errors: AdjustmentErrors;
  set: <K extends keyof AdjustmentFormValues>(key: K, value: AdjustmentFormValues[K]) => void;
  /** every keystroke of the change, valid or not, so the unsaved-changes guard sees invalid typing too */
  setQuantityText: (text: string) => void;
}

/**
 * The adjustment form's values (first product, Good output, Measured), the six checks on "Propose adjustment", the
 * unsaved-changes guard and the proposal itself; `onSaved` receives the saved adjustment (page 11 ruling 12).
 */
export function useAdjustmentForm(period: PeriodDetailView, onSaved: (saved: PeriodAdjustmentView) => void) {
  const [start] = useState<AdjustmentFormValues>(() => emptyAdjustment(period.slices[0]?.id ?? ''));
  const [values, setValues] = useState<AdjustmentFormValues>(start);
  const [errors, setErrors] = useState<AdjustmentErrors>({});
  const [quantityText, setQuantityText] = useState('');
  const propose = useProposeAdjustment();
  useUnsavedChangesGuard(hasUnsavedChanges({ ...values, quantityText }, { ...start, quantityText: '' }, [propose.isPending]));
  const set: AdjustmentFormState['set'] = (key, value) => setValues((prev) => ({ ...prev, [key]: value }));
  const save = async () => {
    const found = validateAdjustment(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const saved = await propose.submit(adjustmentBody(values)).catch(() => null);
    if (saved) onSaved(saved);
  };
  const state: AdjustmentFormState = { values, errors, set, setQuantityText };
  return { state, propose, save };
}
