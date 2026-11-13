import { hasUnsavedChanges, useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import type { EventFormState } from './use-event-form';

/** Page 31 Ask 1: the shared leave prompt, worded for a form that keeps a browser draft. */
export const DRAFT_LEAVE_MESSAGE = 'This event is not saved yet. Your changes stay as a draft in this browser until you save or discard them.';
const DRAFT_LEAVE_WORDS = { confirmLabel: 'Leave, keep the draft', destructive: false };

/**
 * Asks before an in-app link or Back leaves the form with typed changes (ruling 26). Save, "Keep draft and close" and
 * Discard navigate in code, so they pass through; nothing asks while a save is running.
 */
export function useEventFormLeave(form: Pick<EventFormState, 'draft'>, saving: boolean) {
  return useUnsavedChangesGuard(hasUnsavedChanges(form.draft.values, form.draft.initial, [saving]), DRAFT_LEAVE_MESSAGE, DRAFT_LEAVE_WORDS);
}
