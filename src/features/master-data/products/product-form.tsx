import type { FormEvent } from 'react';
import { FormPart } from '@/features/ux-kit/form-part';
import { ActingPlantField } from '../components/acting-plant-field';
import { FormActions } from '../components/form-actions';
import { TextField } from '../components/text-field';
import type { FieldErrors } from '../model/field-errors';
import type { ProductDraft } from './product-form-model';
import { AvailabilityPart, LegacyPart } from './product-form-parts';
import { useOrganizationName } from './use-organization-name';

export interface ProductFormProps {
  draft: ProductDraft;
  errors: FieldErrors;
  onChange: (patch: Partial<ProductDraft>) => void;
  onSave: () => void;
  saving: boolean;
  /** the draft has unsaved edits */
  dirty?: boolean;
  isNew: boolean;
  readOnly: boolean;
  /** an existing product's legacy standard cost, shown read-only (Ask 49.1) */
  legacyStandardCost?: string | null;
}

/** For writers of a shared product, the visible line above the buttons (page 49 ruling 8, was an ⓘ). */
function SharedLine() {
  return <p className="text-sm text-muted-foreground">Changes apply to every plant of {useOrganizationName()}.</p>;
}

/**
 * The product's fields in titled parts (page 49 rulings 7, 10, 11): Identity (the plant first on create; an existing
 * product states its plant or organization once, in the band's badge and the header, UI review 49.2), an untitled
 * Description part, "Available to" on create only, and the folded read-only "Legacy values" on an existing product;
 * 40 px; Create / Save changes and Cancel at the foot.
 */
export function ProductForm({ draft, errors, onChange, onSave, saving, dirty, isNew, readOnly, legacyStandardCost }: ProductFormProps) {
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSave();
  };
  const shared = draft.availability === 'organization';
  return (
    <form onSubmit={submit} className="space-y-4" noValidate aria-label={isNew ? 'Create product' : 'Edit product'}>
      <FormPart title="Identity">
        {isNew && <ActingPlantField editable={!readOnly} />}
        <TextField id="name" label="Name" value={draft.name} onChange={(name) => onChange({ name })} error={errors.name} required asText={readOnly} />
        <TextField id="code" label="Code" value={draft.code} onChange={(code) => onChange({ code })} error={errors.code} hint="Unique across the organization's products." required asText={readOnly} />
        <TextField id="uom" label="Unit of measure" value={draft.uom} onChange={(uom) => onChange({ uom })} placeholder="e.g. t" asText={readOnly} />
        <TextField id="family" label="Family" value={draft.family} onChange={(family) => onChange({ family })} placeholder="e.g. HDPE film" asText={readOnly} />
      </FormPart>
      <FormPart>
        <div className="sm:col-span-2">
          <TextField id="description" label="Description" value={draft.description} onChange={(description) => onChange({ description })} multiline asText={readOnly} />
        </div>
        <div className="sm:col-span-2">
          <TextField id="spec" label="Spec" value={draft.spec} onChange={(spec) => onChange({ spec })} multiline asText={readOnly} />
        </div>
      </FormPart>
      {isNew && <AvailabilityPart value={draft.availability} onChange={(availability) => onChange({ availability })} error={errors.availability} />}
      {!isNew && <LegacyPart standardCost={legacyStandardCost} />}
      {!readOnly && shared && !isNew && <SharedLine />}
      {!readOnly && <FormActions isNew={isNew} saving={saving} dirty={dirty} cancelTo="/master-data/products" />}
    </form>
  );
}
