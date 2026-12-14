import { backdateErrors, overlapOf, type BackdateDraft } from '@/features/policy-backdate/backdate-model';
import type { PolicySummaryRow } from './policy-summary';
import { CORRECT_FIRST } from './stop-engine-model';

/** Why the notes step is closed: a backdate without its reason, or in the future. */
export const backdateBlocked = (backdate: BackdateDraft) => (Object.keys(backdateErrors(backdate)).length > 0 ? CORRECT_FIRST : null);

/** The note and the backdate as review rows (nothing when empty). */
export function notesRows(notes: string, backdate: BackdateDraft, dateTime: (iso: string) => string): PolicySummaryRow[] {
  return [
    ...(notes.trim() ? [{ label: 'Notes', value: notes.trim() }] : []),
    ...(backdate.effectiveFrom ? [{ label: 'Backdated to', value: dateTime(backdate.effectiveFrom) }, { label: 'Reason for backdating', value: backdate.reason.trim() }] : []),
  ];
}

/** "Back to the form": a refused backdate (it overlaps calculated periods) opens the notes step, anything else the first. */
export const refusedStepOf = (notesStep: number) => (failure: unknown) => (overlapOf(failure) ? notesStep : 0);
