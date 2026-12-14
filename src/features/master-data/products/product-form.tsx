import type { FormEvent } from 'react';
import type { FieldErrors } from '../model/field-errors';
import { EditFormButtons } from '../plant-equipment/edit-form-buttons';
import { EDIT_FIELDS_CLASS, TextAreaField, TextInputField } from '../plant-equipment/form-fields';
import type { ProductDraft } from './product-form-model';

export interface ProductFieldsProps {
  draft: ProductDraft;
  errors: FieldErrors;
  onChange: (patch: Partial<ProductDraft>) => void;
}

/** The family ("e.g. HDPE film"), sized to its content. */
export function FamilyField({ draft, errors, onChange }: ProductFieldsProps) {
  return <TextInputField id="family" label="Family" value={draft.family} onChange={(family) => onChange({ family })} error={errors.family} placeholder="e.g. HDPE film" widthClass="w-56" />;
}

/** The description and the spec, each three lines. */
export function DescriptionFields({ draft, errors, onChange }: ProductFieldsProps) {
  return (
    <>
      <TextAreaField id="description" label="Description" value={draft.description} onChange={(description) => onChange({ description })} error={errors.description} />
      <TextAreaField id="spec" label="Spec" value={draft.spec} onChange={(spec) => onChange({ spec })} error={errors.spec} />
    </>
  );
}

export interface ProductFormProps extends ProductFieldsProps {
  onSave: () => void;
  saving: boolean;
  /** the draft has unsaved edits: "Save changes" waits for one */
  dirty: boolean;
  onCancel: () => void;
}

/**
 * The product's edit form in the Details card (owner 14 Dec 2026): name, code and family sized to their content, the
 * description and spec; who can use it is set at creation. The quantity unit lives on each production profile and costs
 * in the valuation rates (6.4c), so the product has neither.
 */
export function ProductForm({ draft, errors, onChange, onSave, saving, dirty, onCancel }: ProductFormProps) {
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSave();
  };
  const fields = { draft, errors, onChange };
  return (
    <form onSubmit={submit} className="space-y-4" noValidate aria-label="Edit product">
      <div className={EDIT_FIELDS_CLASS}>
        <TextInputField id="name" label="Name" value={draft.name} onChange={(name) => onChange({ name })} error={errors.name} required widthClass="w-80" />
        <TextInputField id="code" label="Code" value={draft.code} onChange={(code) => onChange({ code })} error={errors.code} hint="Unique across the organization's products." required widthClass="w-48" mono />
        <FamilyField {...fields} />
      </div>
      <DescriptionFields {...fields} />
      <EditFormButtons saving={saving} dirty={dirty} onCancel={onCancel} reasonId="product-form-reason" />
    </form>
  );
}
