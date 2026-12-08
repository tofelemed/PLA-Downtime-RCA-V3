import type { MasterUnitView } from '../api/master-data-types';
import { requiredText, textOrNull, type FieldErrors } from '../model/field-errors';

export interface UnitDraft {
  code: string;
  name: string;
  /** '' = the plant's default site */
  siteId: string;
  description: string;
  /** F01 (5.7a/b): the unit's losses count in plant totals */
  countsInPlantTotal: boolean;
}

export interface UnitBody {
  code: string;
  name: string;
  /** null = the plant's default site */
  siteId: string | null;
  description: string | null;
  countsInPlantTotal: boolean;
}

const EMPTY_UNIT: UnitDraft = { code: '', name: '', siteId: '', description: '', countsInPlantTotal: true };

export function unitDraftOf(unit: MasterUnitView | null): UnitDraft {
  if (!unit) return { ...EMPTY_UNIT };
  return {
    code: unit.code,
    name: unit.name,
    siteId: unit.siteId ?? '',
    description: unit.description ?? '',
    countsInPlantTotal: unit.countsInPlantTotal ?? true,
  };
}

export function validateUnit(draft: UnitDraft): FieldErrors {
  return {
    name: requiredText(draft.name, 'Name'),
    code: requiredText(draft.code, 'Code'),
  };
}

/** The whole unit as a body (create, and the PATCH of a form that edits every field). */
export function unitBodyOf(draft: UnitDraft): UnitBody {
  return {
    code: draft.code.trim(),
    name: draft.name.trim(),
    siteId: draft.siteId || null,
    description: textOrNull(draft.description),
    countsInPlantTotal: draft.countsInPlantTotal,
  };
}

