import type { CreateOrganizationInput, CreatePlantInput, WeekStart } from '@/api/v2/types/administration';
import { weekendError } from '@/features/settings/weekend-days';
import type { CalendarSystem, DigitSystem } from '@/lib/dates';
import type { HierarchyFieldErrors, HierarchyFieldValues } from './hierarchy-fields';

const CODE = /^[A-Za-z0-9][A-Za-z0-9_.-]*$/;
/** The week a new plant starts with (Task 1.6, A26): the HDPE week, Saturday start and Thursday–Friday weekend. */
const HDPE_WEEK_START: WeekStart = 'saturday';
const HDPE_WEEKEND: readonly number[] = [4, 5];

export interface HierarchyFormValues extends HierarchyFieldValues {
  organizationId: string;
  weekStart: WeekStart;
  weekendDays: number[];
  calendarSystem: CalendarSystem;
  digits: DigitSystem;
}

export function validateHierarchy(values: HierarchyFormValues, plant: boolean): HierarchyFieldErrors {
  const errors: HierarchyFieldErrors = {};
  if (!CODE.test(values.code)) errors.code = 'Use letters, digits, “-”, “_” or “.”, starting with a letter or digit.';
  if (!values.name.trim()) errors.name = 'Enter a name.';
  if (plant && !values.organizationId) errors.organizationId = 'Choose the organization.';
  if (plant && !values.timezone) errors.timezone = 'Choose the plant’s time zone.';
  const weekend = plant ? weekendError(values.weekendDays) : null;
  if (weekend) errors.weekendDays = weekend;
  return errors;
}

/**
 * An empty form with the HDPE week, the Gregorian calendar and Latin digits pre-selected (S4); "Add plant" on an
 * organization row preselects it (`?organizationId=`).
 */
export function initialValues(organizationId: string | null): HierarchyFormValues {
  return {
    code: '',
    name: '',
    description: '',
    organizationId: organizationId ?? '',
    timezone: '',
    weekStart: HDPE_WEEK_START,
    weekendDays: [...HDPE_WEEKEND],
    calendarSystem: 'gregorian',
    digits: 'latin',
  };
}

/** "Add another": an empty form that keeps the organization, the week, the calendar and the digits just used. */
export function anotherOf(values: HierarchyFormValues): HierarchyFormValues {
  const { weekStart, calendarSystem, digits } = values;
  return { ...initialValues(values.organizationId || null), weekStart, weekendDays: [...values.weekendDays], calendarSystem, digits };
}

export function organizationBodyOf(values: HierarchyFormValues): CreateOrganizationInput {
  const description = values.description.trim();
  return { code: values.code, name: values.name.trim(), ...(description ? { description } : {}) };
}

/** The week start and weekend days are always sent: the server has no default (Task 1.6, A19); so are the calendar and digits (S4). */
export function plantBodyOf(values: HierarchyFormValues): CreatePlantInput {
  return {
    ...organizationBodyOf(values),
    organizationId: values.organizationId,
    timezone: values.timezone,
    weekStart: values.weekStart,
    weekendDays: values.weekendDays,
    calendarSystem: values.calendarSystem,
    digits: values.digits,
  };
}
