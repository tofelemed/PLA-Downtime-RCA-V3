import type { FieldErrors } from '../model/field-errors';
import { TextAreaField, TextInputField } from '../plant-equipment/form-fields';
import type { TemplateDraft } from './template-form-model';

export interface TemplateFieldsProps {
  draft: TemplateDraft;
  errors: FieldErrors;
  onChange: (next: Partial<TemplateDraft>) => void;
}

/** Name and category of a template, each sized to its content; the category's example on hover. */
export function TemplateNameFields({ draft, errors, onChange }: TemplateFieldsProps) {
  return (
    <>
      <TextInputField id="name" label="Name" value={draft.name} onChange={(name) => onChange({ name })} error={errors.name} required widthClass="w-80" />
      <TextInputField id="category" label="Category" value={draft.category} onChange={(category) => onChange({ category })} error={errors.category} hint="e.g. Equipment failure" required widthClass="w-64" />
    </>
  );
}

/** The template's description, three lines. */
export function TemplateDescriptionField({ draft, errors, onChange }: TemplateFieldsProps) {
  return <TextAreaField id="description" label="Description" value={draft.description} onChange={(description) => onChange({ description })} error={errors.description} />;
}
