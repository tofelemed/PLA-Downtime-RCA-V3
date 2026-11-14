import type { CreateOrganizationInput, CreatePlantInput } from '@/api/v2/types/administration';
import type { HierarchyFieldErrors, HierarchyFieldValues } from './hierarchy-fields';

const CODE = /^[A-Za-z0-9][A-Za-z0-9_.-]*$/;
/** the server picks the week start: Saturday for Iranian plants (Asia/Tehran), Monday otherwise */
export const AUTO_WEEK = 'auto';

export interface HierarchyFormValues extends HierarchyFieldValues {
  organizationId: string;
  weekStart: string;
}

export function validateHierarchy(values: HierarchyFormValues, plant: boolean): HierarchyFieldErrors {
  const errors: HierarchyFieldErrors = {};
  if (!CODE.test(values.code)) errors.code = 'Use letters, digits, “-”, “_” or “.”, starting with a letter or digit.';
  if (!values.name.trim()) errors.name = 'Enter a name.';
  if (plant && !values.organizationId) errors.organizationId = 'Choose the organization.';
  if (plant && !values.timezone) errors.timezone = 'Choose the plant’s time zone.';
  return errors;
}

/** An empty form; "Add plant" on an organization row preselects it (`?organizationId=`). */
export function initialValues(organizationId: string | null): HierarchyFormValues {
  return { code: '', name: '', description: '', organizationId: organizationId ?? '', timezone: '', weekStart: AUTO_WEEK };
}

/** "Add another": an empty form that keeps the organization and the week start just used. */
export function anotherOf(values: HierarchyFormValues): HierarchyFormValues {
  return { ...initialValues(values.organizationId || null), weekStart: values.weekStart };
}

export function organizationBodyOf(values: HierarchyFormValues): CreateOrganizationInput {
  const description = values.description.trim();
  return { code: values.code, name: values.name.trim(), ...(description ? { description } : {}) };
}

/** The week start is left out on "Automatic": the server picks it from the time zone. */
export function plantBodyOf(values: HierarchyFormValues): CreatePlantInput {
  const weekStart = values.weekStart === AUTO_WEEK ? {} : { weekStart: values.weekStart };
  return { ...organizationBodyOf(values), organizationId: values.organizationId, timezone: values.timezone, ...weekStart };
}
