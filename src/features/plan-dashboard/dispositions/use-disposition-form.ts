import { useState } from 'react';
import type { LotDispositionView, PeriodDetailView } from '@/api/v2/types/periods';
import { hasUnsavedChanges, useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { useProposeDisposition } from '../hooks/use-disposition-commands';
import { dispositionBody, emptyDisposition, validateDisposition, type DispositionErrors, type DispositionFormValues } from '../model/disposition-form';
import { pickErrors, withStepErrors } from '../model/form-steps';

/** What the steps of the disposition form read and write. */
export interface DispositionFormState {
  values: DispositionFormValues;
  errors: DispositionErrors;
  set: <K extends keyof DispositionFormValues>(key: K, value: DispositionFormValues[K]) => void;
}

type Field = keyof DispositionFormValues;

/**
 * The disposition form's values (the first product, Downgrade, the period's window; or the correction's), the checks —
 * per step on Next, all of them on the save — the unsaved-changes guard (off once saved) and the record itself (page 12;
 * owner P02 step form). The unit is the chosen product's in the period, "t" when it has none (ruling 17, flagged to
 * backend). `saved` is the recorded row once the server accepted it.
 */
export function useDispositionForm(period: PeriodDetailView, initial: DispositionFormValues | undefined) {
  const [start] = useState<DispositionFormValues>(() => initial ?? emptyDisposition(period, period.slices[0]?.productId ?? ''));
  const [values, setValues] = useState<DispositionFormValues>(start);
  const [errors, setErrors] = useState<DispositionErrors>({});
  const [saved, setSaved] = useState<LotDispositionView | null>(null);
  const propose = useProposeDisposition();
  const { confirmLeave } = useUnsavedChangesGuard(hasUnsavedChanges(values, start, [propose.isPending, saved !== null]));
  const set: DispositionFormState['set'] = (key, value) => setValues((prev) => ({ ...prev, [key]: value }));
  const uom = period.slices.find((s) => s.productId === values.productId)?.quantityUom ?? 't';
  const checkStep = (fields: readonly Field[]) => {
    const own = pickErrors(validateDisposition(values), fields);
    setErrors((current) => withStepErrors(current, own, fields));
    return Object.keys(own).length === 0;
  };
  /** Runs every check, then records; resolves with the messages found (none when it went to the server). */
  const save = async (): Promise<DispositionErrors> => {
    const found = validateDisposition(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return found;
    const result = await propose.submit(dispositionBody(values, { unitId: period.unitId, uom })).catch(() => null);
    if (result) setSaved(result);
    return found;
  };
  const state: DispositionFormState = { values, errors, set };
  return { state, uom, propose, save, saved, checkStep, confirmLeave };
}
