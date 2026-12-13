import type { FormEvent } from 'react';
import { FormPart } from '@/features/ux-kit/form-part';
import { GATEWAY_CODE_LABEL, nameWithFollowingCode, needsTypedCode, TYPE_GATEWAY_CODE_HINT } from '@/features/ux-kit/format/gateway-code';
import { ActingPlantField } from '../components/acting-plant-field';
import { FormActions } from '../components/form-actions';
import { TextField } from '../components/text-field';
import type { FieldErrors } from '../model/field-errors';
import type { ProductDraft } from './product-form-model';
import { AvailabilityPart } from './product-form-parts';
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
}

/** For writers of a shared product, the visible line above the buttons (page 49 ruling 8, was an ⓘ). */
function SharedLine() {
  return <p className="text-sm text-muted-foreground">Changes apply to every plant of {useOrganizationName()}.</p>;
}

/**
 * The product's fields in titled parts (page 49 rulings 7, 10, 11): Identity (the plant first on create; an existing
 * product states its plant or organization once, in the band's badge and the header, UI review 49.2), an untitled
 * Description part and "Available to" on create only; 40 px; Create / Save changes and Cancel at the foot. The quantity
 * unit lives on each production profile and costs in the valuation rates (6.4c), so the product has neither.
 */
/** the create form proposes the code from the name; the gateway matches on it */
const NEW_CODE_HINT = 'Proposed from the name; change it to the code the gateway sends. Unique across the organization.';

export function ProductForm({ draft, errors, onChange, onSave, saving, dirty, isNew, readOnly }: ProductFormProps) {
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSave();
  };
  const shared = draft.availability === 'organization';
  return (
    <form onSubmit={submit} className="space-y-4" noValidate aria-label={isNew ? 'Create product' : 'Edit product'}>
      <FormPart title="Identity">
        {isNew && <ActingPlantField editable={!readOnly} />}
        <TextField id="name" label="Name" value={draft.name} onChange={(name) => onChange(isNew ? nameWithFollowingCode(draft, name) : { name })} error={errors.name} required asText={readOnly} />
        <TextField id="code" label={isNew ? GATEWAY_CODE_LABEL : 'Code'} value={draft.code} onChange={(code) => onChange({ code })} error={errors.code} hint={isNew ? (needsTypedCode(draft) ? TYPE_GATEWAY_CODE_HINT : NEW_CODE_HINT) : "Unique across the organization's products."} required asText={readOnly} />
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
      {!readOnly && shared && !isNew && <SharedLine />}
      {!readOnly && <FormActions isNew={isNew} saving={saving} dirty={dirty} cancelTo="/master-data/products" />}
    </form>
  );
}
