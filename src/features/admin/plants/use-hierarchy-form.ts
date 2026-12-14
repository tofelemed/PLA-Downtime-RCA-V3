import { useMemo, useState } from 'react';
import { useOrganizations } from '@/api/v2/queries/administration-config';
import { hasUnsavedChanges, useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import type { HierarchyFieldErrors } from './hierarchy-fields';
import { anotherOf, initialValues, organizationBodyOf, plantBodyOf, validateHierarchy, type HierarchyFormValues } from './hierarchy-form-model';
import { hierarchyFieldErrorsOf, useHierarchyCreate } from './use-hierarchy-create';

/**
 * State of the create step forms: the values against the form's starting point, the live checks each step's Next waits
 * for, the shared unsaved-changes guard (paused while saving and once saved, so the success screen's links pass), the
 * create calls and "Add another". A refusal marks the refused fields.
 */
export function useHierarchyForm(plant: boolean) {
  const [params] = useLatestSearchParams();
  const [baseline, setBaseline] = useState<HierarchyFormValues>(() => initialValues(params.get('organizationId')));
  const [values, setValues] = useState<HierarchyFormValues>(baseline);
  const [errors, setErrors] = useState<HierarchyFieldErrors>({});
  const organizations = useOrganizations();
  const writable = useMemo(() => (organizations.data?.items ?? []).filter((org) => org.canAddPlants), [organizations.data]);
  const create = useHierarchyCreate(organizations.data?.items ?? []);
  const { confirmLeave } = useUnsavedChangesGuard(hasUnsavedChanges(values, baseline, [create.busy, create.created !== null]));
  const checks = validateHierarchy(values, plant);
  const set = (patch: Partial<HierarchyFormValues>) => setValues((current) => ({ ...current, ...patch }));
  const addAnother = () => {
    const next = anotherOf(values);
    setValues(next);
    setBaseline(next);
    setErrors({});
    create.reset();
  };
  const save = async () => {
    setErrors(checks);
    if (Object.keys(checks).length) return;
    try {
      if (plant) await create.plant(plantBodyOf(values));
      else await create.organization(organizationBodyOf(values));
    } catch (error) {
      // the failure screen explains the refusal; the refused fields are marked when the form is back
      setErrors(hierarchyFieldErrorsOf(error));
    }
  };
  return { values, errors, checks, set, save, create, writable, addAnother, confirmLeave };
}

export type HierarchyForm = ReturnType<typeof useHierarchyForm>;
