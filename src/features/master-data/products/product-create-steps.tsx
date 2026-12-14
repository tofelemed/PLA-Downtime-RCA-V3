import { GATEWAY_CODE_LABEL, nameWithFollowingCode, needsTypedCode, TYPE_GATEWAY_CODE_HINT } from '@/features/ux-kit/format/gateway-code';
import { PRODUCT_AVAILABILITY_LABELS } from '@/features/ux-kit/labels';
import type { FormStep } from '@/features/ux-kit/step-form';
import type { MasterProductView } from '../api/master-data-types';
import { ActingPlantField, usePlantLabel } from '../components/acting-plant-field';
import { blockedOf } from '../plant-equipment/create-outcome';
import { STEP_CLASS, TextInputField } from '../plant-equipment/form-fields';
import { RecordFacts } from '../plant-equipment/record-facts';
import type { StepCreate } from '../plant-equipment/use-step-create';
import { DescriptionFields, FamilyField } from './product-form';
import type { ProductDraft } from './product-form-model';
import { AvailabilityPart } from './product-form-parts';

type ProductCreate = StepCreate<ProductDraft, MasterProductView>;

/** The fields each step holds: a step's Next waits for their checks; a refusal sends the form back to the first step with one. */
export const PRODUCT_STEP_FIELDS: Readonly<Record<string, readonly string[]>> = {
  identity: ['name', 'code', 'family'],
  availability: ['availability'],
  description: ['description', 'spec'],
};

/** the create form proposes the code from the name; the gateway matches on it */
const NEW_CODE_HINT = 'Proposed from the name; change it to the code the gateway sends. Unique across the organization.';

/** The plant, the name and gateway code, the family. */
function IdentityStep({ form }: { form: ProductCreate }) {
  const { draft, patch, errors } = form;
  return (
    <div className={STEP_CLASS}>
      <ActingPlantField editable />
      <TextInputField id="name" label="Name" value={draft.name} onChange={(name) => patch(nameWithFollowingCode(draft, name))} error={errors.name} required widthClass="w-80" />
      <TextInputField
        id="code"
        label={GATEWAY_CODE_LABEL}
        value={draft.code}
        onChange={(code) => patch({ code })}
        error={errors.code}
        hint={NEW_CODE_HINT}
        placeholder={needsTypedCode(draft) ? TYPE_GATEWAY_CODE_HINT : undefined}
        required
        widthClass="w-64"
        mono
      />
      <FamilyField draft={draft} errors={errors} onChange={patch} />
    </div>
  );
}

/** What will be created, as entered. */
function ReviewStep({ draft }: { draft: ProductDraft }) {
  const plant = usePlantLabel();
  return (
    <RecordFacts
      testId="product-review"
      facts={[
        { label: 'Plant', value: plant },
        { label: 'Name', value: draft.name.trim() },
        { label: GATEWAY_CODE_LABEL, value: draft.code.trim(), mono: true },
        { label: 'Family', value: draft.family.trim() },
        { label: 'Available to', value: draft.availability ? PRODUCT_AVAILABILITY_LABELS[draft.availability] : '' },
        { label: 'Description', value: draft.description.trim(), wide: true },
        { label: 'Spec', value: draft.spec.trim(), wide: true },
      ]}
    />
  );
}

/** New product (owner 14 Dec 2026): identity → who can use it → description and spec → review. */
export function productCreateSteps(form: ProductCreate): FormStep[] {
  const anyCheck = Object.values(form.checks).find(Boolean) ?? null;
  const fields = { draft: form.draft, errors: form.errors, onChange: form.patch };
  const availability = <AvailabilityPart value={form.draft.availability} onChange={(next) => form.patch({ availability: next })} error={form.errors.availability} />;
  return [
    { key: 'identity', label: 'Identity', content: <IdentityStep form={form} />, blockedReason: blockedOf(PRODUCT_STEP_FIELDS.identity, form.checks) },
    { key: 'availability', label: 'Available to', content: availability, blockedReason: blockedOf(PRODUCT_STEP_FIELDS.availability, form.checks) },
    { key: 'description', label: 'Description', content: <div className={STEP_CLASS}><DescriptionFields {...fields} /></div>, blockedReason: blockedOf(PRODUCT_STEP_FIELDS.description, form.checks) },
    { key: 'review', label: 'Review', content: <ReviewStep draft={form.draft} />, blockedReason: anyCheck },
  ];
}
