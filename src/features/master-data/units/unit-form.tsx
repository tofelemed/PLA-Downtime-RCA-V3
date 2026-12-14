import type { FormEvent } from 'react';
import type { FieldErrors } from '../model/field-errors';
import { EditFormButtons } from '../plant-equipment/edit-form-buttons';
import { EDIT_FIELDS_CLASS, TextAreaField, TextInputField } from '../plant-equipment/form-fields';
import type { UnitDraft } from './unit-form-model';
import { SiteSelect } from './site-select';

export interface UnitFormProps {
  draft: UnitDraft;
  errors: FieldErrors;
  onChange: (patch: Partial<UnitDraft>) => void;
  onSave: () => void;
  saving: boolean;
  /** the draft has unsaved edits: "Save changes" waits for one */
  dirty: boolean;
  onCancel: () => void;
}

/** Ask 46.1 (a): the code stays editable; its hover says what a change breaks. */
const CODE_HINT = 'Unique in this plant, e.g. EXT-LINE-3. Rate import files name the unit by this code.';
/**
 * The unit's edit form in the Details card (owner 14 Dec 2026): Name, Code, Site and Description sized to their content,
 * the hints on hover; "Counts in plant total" changes through an approved request (P5 review I7), not here. A unit never
 * moves plant, so the form has no plant field.
 */
export function UnitForm({ draft, errors, onChange, onSave, saving, dirty, onCancel }: UnitFormProps) {
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSave();
  };
  return (
    <form onSubmit={submit} className="space-y-4" noValidate aria-label="Edit production unit">
      <div className={EDIT_FIELDS_CLASS}>
        <TextInputField id="name" label="Name" value={draft.name} onChange={(name) => onChange({ name })} error={errors.name} required maxLength={255} widthClass="w-80" />
        <TextInputField id="code" label="Code" value={draft.code} onChange={(code) => onChange({ code })} error={errors.code} hint={CODE_HINT} required maxLength={50} widthClass="w-48" mono />
        <SiteSelect value={draft.siteId} onChange={(siteId) => onChange({ siteId })} />
      </div>
      <TextAreaField id="description" label="Description" value={draft.description} onChange={(description) => onChange({ description })} />
      <EditFormButtons saving={saving} dirty={dirty} onCancel={onCancel} reasonId="unit-form-reason" />
    </form>
  );
}
