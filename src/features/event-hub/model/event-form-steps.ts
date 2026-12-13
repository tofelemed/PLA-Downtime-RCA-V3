import { DECLARED_FIELDS } from './declared-form';
import type { EventFormField, FieldErrors } from './event-form';
import { FAILURE_FIELDS } from './failure-form';
import { QUALITY_FIELDS } from './quality-form';

/**
 * The steps of the event form (owner 13 Dec 2026: step-wise, unit, type and asset first): the event, its time, the
 * type's details and loss, the reason and notes, then a short review with the impacted periods and Save.
 */
export const EVENT_FORM_STEPS = [
  { key: 'event', label: 'Event' },
  { key: 'time', label: 'Time' },
  { key: 'details', label: 'Details' },
  { key: 'reason', label: 'Reason' },
  { key: 'review', label: 'Review' },
] as const;

export type EventFormStepKey = (typeof EVENT_FORM_STEPS)[number]['key'];

/** The form fields each step holds; the review holds none. */
const STEP_FIELDS: Readonly<Record<EventFormStepKey, readonly EventFormField[]>> = {
  event: ['unitId', 'physicalType', 'assetId'],
  time: ['startLocal', 'endLocal', 'durationMinutes', 'intervalMode'],
  details: [
    'scheduleClass', 'oeeComponent', 'impactMode', 'impactPercent', 'plannedEndLocal', 'originUnitId', 'originAssetId',
    ...FAILURE_FIELDS, ...QUALITY_FIELDS, ...DECLARED_FIELDS,
  ],
  reason: ['reasonCodeId', 'splitRows', 'codingNote', 'investigationPending', 'description', 'changeReason'],
  review: [],
};

/** The index of the step that holds a field; fields of no step belong to the review. */
export function stepIndexOf(field: string): number {
  const index = EVENT_FORM_STEPS.findIndex((step) => (STEP_FIELDS[step.key] as readonly string[]).includes(field));
  return index === -1 ? EVENT_FORM_STEPS.length - 1 : index;
}

const messagesOf = (errors: FieldErrors) => Object.entries(errors).filter((entry): entry is [string, string] => typeof entry[1] === 'string' && entry[1] !== '');

/** The first step with a message (validation or the server's), or null when none has one. */
export function firstErrorStep(errors: FieldErrors): number | null {
  const steps = messagesOf(errors).map(([field]) => stepIndexOf(field));
  return steps.length > 0 ? Math.min(...steps) : null;
}

/** The form's own messages on a step's fields (Next shows them on the fields and stays); empty when the step is complete. */
export function stepErrors(errors: FieldErrors, key: EventFormStepKey): FieldErrors {
  const fields = STEP_FIELDS[key] as readonly string[];
  return Object.fromEntries(messagesOf(errors).filter(([field]) => fields.includes(field))) as FieldErrors;
}
