import { useState } from 'react';
import { useCreateAttribute } from '@/api/v2/queries/administration-config';
import type { AttributeDefinitionView, AttributeEntityType } from '@/api/v2/types/administration';
import { fieldErrorsOf } from '@/features/master-data/model/field-errors';
import { hasUnsavedChanges, useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { emptyAttributeForm, toAttributeInput, validateAttributeForm, type AttributeFormErrors, type AttributeFormValues } from './attribute-form-model';

export interface AttributeCreate {
  values: AttributeFormValues;
  set: (patch: Partial<AttributeFormValues>) => void;
  /** the form's own checks on the current values: a step's Next stays closed while one of its fields fails */
  checks: AttributeFormErrors;
  /** the fields marked on screen: the fields a refusal named */
  errors: AttributeFormErrors;
  save: () => Promise<void>;
  saving: boolean;
  created: AttributeDefinitionView | null;
  failure: unknown;
  clearFailure: () => void;
  addAnother: () => void;
  dirty: boolean;
  confirmLeave: () => Promise<boolean>;
}

/**
 * New custom attribute (owner 14 Dec 2026): the values, their checks and the one POST with the same body as before. A
 * success keeps the definition for the success screen; a refusal keeps the error for the failure screen and marks the
 * refused fields. Leaving with typed values asks first, as the form page did.
 */
export function useAttributeCreate(level: AttributeEntityType): AttributeCreate {
  const create = useCreateAttribute();
  const [baseline, setBaseline] = useState(() => emptyAttributeForm(level));
  const [values, setValues] = useState(baseline);
  const [errors, setErrors] = useState<AttributeFormErrors>({});
  const [created, setCreated] = useState<AttributeDefinitionView | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const dirty = hasUnsavedChanges(values, baseline, [create.isPending, created !== null]);
  const { confirmLeave } = useUnsavedChangesGuard(dirty);
  const checks = validateAttributeForm(values, 'create');
  const save = async () => {
    if (Object.keys(checks).length > 0) return;
    setFailure(null);
    try {
      setCreated(await create.submit(toAttributeInput(values, 'create')));
    } catch (error) {
      setErrors(fieldErrorsOf(error));
      setFailure(error);
    }
  };
  const addAnother = () => {
    const fresh = emptyAttributeForm(values.entityType);
    setBaseline(fresh);
    setValues(fresh);
    setErrors({});
    setCreated(null);
    setFailure(null);
  };
  const set = (patch: Partial<AttributeFormValues>) => {
    setValues((current) => ({ ...current, ...patch }));
    setErrors((current) => (Object.keys(current).length ? {} : current));
  };
  return { values, set, checks, errors, save, saving: create.isPending, created, failure, clearFailure: () => setFailure(null), addAnother, dirty, confirmLeave };
}
