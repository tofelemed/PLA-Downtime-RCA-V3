import { nameWithFollowingCode, needsTypedCode, TYPE_CODE_HINT } from '@/features/ux-kit/format/gateway-code';
import type { FieldErrors } from '../model/field-errors';
import { TextAreaField, TextInputField } from '../plant-equipment/form-fields';
import type { ChecklistDraft } from './checklist-form-model';

export interface ChecklistFieldsProps {
  draft: ChecklistDraft;
  errors: FieldErrors;
  onChange: (next: Partial<ChecklistDraft>) => void;
  /** a new checklist proposes its code from the name (S7); a stored one keeps its code */
  isNew: boolean;
}

/** The code's rule on hover. */
function codeHint(isNew: boolean, draft: ChecklistDraft): string {
  if (!isNew) return 'Unique, e.g. VC-BEARING.';
  return needsTypedCode(draft) ? TYPE_CODE_HINT : 'Proposed from the name; you can change it. Unique, e.g. VC-BEARING.';
}

/** Name and code of a checklist, each sized to its content. */
export function ChecklistNameFields({ draft, errors, onChange, isNew }: ChecklistFieldsProps) {
  return (
    <>
      <TextInputField id="name" label="Name" value={draft.name} onChange={(name) => onChange(isNew ? nameWithFollowingCode(draft, name) : { name })} error={errors.name} required widthClass="w-80" />
      <TextInputField id="code" label="Code" value={draft.code} onChange={(code) => onChange({ code })} error={errors.code} hint={codeHint(isNew, draft)} required widthClass="w-56" mono />
    </>
  );
}

/** The checklist's description, three lines. */
export function ChecklistDescriptionField({ draft, errors, onChange }: Omit<ChecklistFieldsProps, 'isNew'>) {
  return <TextAreaField id="description" label="Description" value={draft.description} onChange={(description) => onChange({ description })} error={errors.description} />;
}
