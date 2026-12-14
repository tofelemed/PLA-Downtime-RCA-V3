import type { VerificationChecklistView } from '../api/master-data-types';
import { requiredText, textOrNull, type FieldErrors } from '../model/field-errors';

export interface ChecklistDraft {
  code: string;
  name: string;
  description: string;
  items: string[];
}

/** The body no longer carries a color (Ask 54.3): a stored value stays as it is, an empty one is never sent as a default. */
export interface ChecklistBody {
  code: string;
  name: string;
  description: string | null;
  items: string[];
}

export const checklistDraftOf = (checklist: VerificationChecklistView | null): ChecklistDraft => ({
  code: checklist?.code ?? '',
  name: checklist?.name ?? '',
  description: checklist?.description ?? '',
  items: checklist?.items ?? [],
});

export const checklistBodyOf = (draft: ChecklistDraft): ChecklistBody => ({
  code: draft.code.trim(),
  name: draft.name.trim(),
  description: textOrNull(draft.description),
  items: draft.items,
});

export const validateChecklist = (draft: ChecklistDraft): FieldErrors => ({ code: requiredText(draft.code, 'Code'), name: requiredText(draft.name, 'Name') });
