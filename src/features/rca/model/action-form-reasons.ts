import { VERIFIER_IS_OWNER, verifierIsOwner, type ActionForm } from './action-form';

/**
 * Why an action form's button is disabled (page 19 ruling 37; owner rule "disabled buttons say why"). Null when it may
 * be sent; the server checks the same rules again.
 */
export const ACTION_TITLE_MISSING = "Enter the action's title.";
export const NOTHING_CHANGED = 'Change a field to save.';

type ReasonFields = Pick<ActionForm, 'title' | 'ownerId' | 'verifierId'>;

/** "Add action": a title, and a verifier who is not the owner. */
export function addActionBlockedReason(form: ReasonFields): string | null {
  if (form.title.trim() === '') return ACTION_TITLE_MISSING;
  return verifierIsOwner(form) ? VERIFIER_IS_OWNER : null;
}

/** "Save changes" of the edit form: the same rules, and something changed. */
export function saveActionBlockedReason(form: ReasonFields, changed: boolean): string | null {
  return addActionBlockedReason(form) ?? (changed ? null : NOTHING_CHANGED);
}
