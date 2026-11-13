import { useState } from 'react';
import type { LotDispositionView, PeriodDetailView } from '@/api/v2/types/periods';
import { hasUnsavedChanges, useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { useProposeDisposition } from '../hooks/use-disposition-commands';
import { dispositionBody, emptyDisposition, validateDisposition, type DispositionErrors, type DispositionFormValues } from '../model/disposition-form';

/** What the parts of the disposition form read and write. */
export interface DispositionFormState {
  values: DispositionFormValues;
  errors: DispositionErrors;
  set: <K extends keyof DispositionFormValues>(key: K, value: DispositionFormValues[K]) => void;
}

/**
 * The disposition form's values (the first product, Downgrade, the period's window; or the correction's), the checks on
 * "Record disposition", the unsaved-changes guard and the record itself; `onSaved` receives the saved row (ruling 14).
 * The unit is the chosen product's in the period, "t" when it has none (ruling 17, flagged to backend).
 */
export function useDispositionForm(period: PeriodDetailView, initial: DispositionFormValues | undefined, onSaved: (saved: LotDispositionView) => void) {
  const [start] = useState<DispositionFormValues>(() => initial ?? emptyDisposition(period, period.slices[0]?.productId ?? ''));
  const [values, setValues] = useState<DispositionFormValues>(start);
  const [errors, setErrors] = useState<DispositionErrors>({});
  const propose = useProposeDisposition();
  useUnsavedChangesGuard(hasUnsavedChanges(values, start, [propose.isPending]));
  const set: DispositionFormState['set'] = (key, value) => setValues((prev) => ({ ...prev, [key]: value }));
  const uom = period.slices.find((s) => s.productId === values.productId)?.quantityUom ?? 't';
  const save = async () => {
    const found = validateDisposition(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const saved = await propose.submit(dispositionBody(values, { unitId: period.unitId, uom })).catch(() => null);
    if (saved) onSaved(saved);
  };
  const state: DispositionFormState = { values, errors, set };
  return { state, uom, propose, save };
}
