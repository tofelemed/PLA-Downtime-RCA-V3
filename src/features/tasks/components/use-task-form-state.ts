import { useState, type FormEvent } from 'react';
import { hasUnsavedChanges, useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { type TaskFormErrors, type TaskFormValues, validateTaskForm } from '../model/task-form';

/** What the parts of the task form read and write. */
export interface TaskFormState {
  values: TaskFormValues;
  errors: TaskFormErrors;
  busy: boolean;
  /** the last refused save, shown inline above the buttons (page 28 ruling 10); null when none */
  refusal: unknown;
  /** unsaved edits (the Edit task dialog's Save is closed without them) */
  dirty: boolean;
  set: (patch: Partial<TaskFormValues>) => void;
  submit: (event: FormEvent) => Promise<void>;
}

/**
 * The Edit task dialog's values, the checks, the save and its refusal, and the shared unsaved-changes guard (Ask 1, ruling
 * 14): in-app links (Cancel included) and back / forward ask before discarding typed text; saving passes through.
 * `onSubmit` rejects with the refusal; the typing is kept.
 */
export function useTaskFormState(initial: TaskFormValues, onSubmit: (values: TaskFormValues) => Promise<unknown>, readOnly: boolean): TaskFormState {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<TaskFormErrors>({});
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<unknown>(null);
  useUnsavedChangesGuard(hasUnsavedChanges(values, initial, [readOnly, busy]));
  const set = (patch: Partial<TaskFormValues>) => setValues((current) => ({ ...current, ...patch }));
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const found = validateTaskForm(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setBusy(true);
    setRefusal(null);
    try {
      await onSubmit(values);
    } catch (error) {
      setRefusal(error);
    } finally {
      setBusy(false);
    }
  };
  return { values, errors, busy, refusal, dirty: hasUnsavedChanges(values, initial, [readOnly]), set, submit };
}
