import type { RcaCaseView, RcaPriority } from '@/api/v2/types/rca';
import { RCA_PRIORITIES } from '@/api/v2/types/rca';
import { formFromCase, type RcaCaseForm } from './rca-form';

/**
 * The definition editor's form (page 19, R-1): the investigation's form with its priority as stored, so a priority
 * nobody set stays null — the editor shows "Not set" and the update sends no priority — instead of becoming "Medium".
 * A new investigation keeps `emptyCaseForm`'s default (page 20).
 */
export interface DefinitionForm extends Omit<RcaCaseForm, 'priority'> {
  priority: RcaPriority | null;
}

/** A stored priority as one of the known ones, or null when none is set. */
export const storedPriority = (value: string | null): RcaPriority | null => RCA_PRIORITIES.find((priority) => priority === value) ?? null;

/** The editor's form of a stored investigation: as `formFromCase`, with the priority as stored. */
export function definitionFormOf(view: RcaCaseView, timeZone: string): DefinitionForm {
  return { ...formFromCase(view, timeZone), priority: storedPriority(view.priority) };
}
