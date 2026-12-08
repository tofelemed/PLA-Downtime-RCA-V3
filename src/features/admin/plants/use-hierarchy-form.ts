import { useMemo, useState, type FormEvent } from 'react';
import { useOrganizations } from '@/api/v2/queries/administration-config';
import { hasUnsavedChanges, useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import type { HierarchyFieldErrors } from './hierarchy-fields';
import { anotherOf, initialValues, organizationBodyOf, plantBodyOf, validateHierarchy, type HierarchyFormValues } from './hierarchy-form-model';
import { hierarchyFieldErrorsOf, useHierarchyCreate } from './use-hierarchy-create';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

/**
 * State of the create forms (page 44 rulings 10, 13): the values against the form's starting point, the shared
 * unsaved-changes guard (paused while saving and once saved, so the result dialog's links pass), validation, the
 * create calls and "Add another".
 */
export function useHierarchyForm(plant: boolean) {
  const [params] = useLatestSearchParams();
  const [baseline, setBaseline] = useState<HierarchyFormValues>(() => initialValues(params.get('organizationId')));
  const [values, setValues] = useState<HierarchyFormValues>(baseline);
  const [errors, setErrors] = useState<HierarchyFieldErrors>({});
  const [saved, setSaved] = useState(false);
  const organizations = useOrganizations();
  const writable = useMemo(() => (organizations.data?.items ?? []).filter((org) => org.canAddPlants), [organizations.data]);
  const addAnother = () => {
    const next = anotherOf(values);
    setValues(next);
    setBaseline(next);
    setSaved(false);
    setErrors({});
  };
  const create = useHierarchyCreate(organizations.data?.items ?? [], addAnother);
  const { confirmLeave } = useUnsavedChangesGuard(hasUnsavedChanges(values, baseline, [create.busy, saved]));
  const set = (patch: Partial<HierarchyFormValues>) => setValues((current) => ({ ...current, ...patch }));
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const found = validateHierarchy(values, plant);
    setErrors(found);
    if (Object.keys(found).length) return;
    try {
      if (plant) await create.plant(plantBodyOf(values));
      else await create.organization(organizationBodyOf(values));
      setSaved(true);
    } catch (error) {
      // the alert above the form explains the refusal; the refused fields are marked here
      setErrors(hierarchyFieldErrorsOf(error));
    }
  };
  return { values, errors, set, submit, create, writable, addAnother, confirmLeave };
}
