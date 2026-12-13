import type { PlanFormMode } from '../hooks/use-plan-form';

/** Field widths that fit their content (owner 13 Dec 2026: shorter inputs); full width on a phone. */
export const FIELD_WIDTH = {
  name: 'w-full sm:w-80',
  select: 'w-full sm:w-56',
  wide: 'w-full sm:w-80',
  number: 'w-full sm:w-40',
  dateTime: 'w-full sm:w-80',
} as const;

/** From version 2 on the unit is the plan's: a new version and the draft of a later version keep it (35.4, 35.11). */
export const keepsPlanUnit = (mode: PlanFormMode) => mode.kind === 'new-version' || (mode.kind === 'edit' && mode.version.version > 1);
