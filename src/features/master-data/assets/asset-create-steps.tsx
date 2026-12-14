import { GATEWAY_CODE_LABEL, nameWithFollowingCode, needsTypedCode, TYPE_GATEWAY_CODE_HINT } from '@/features/ux-kit/format/gateway-code';
import type { FormStep } from '@/features/ux-kit/step-form';
import type { MasterAssetView, MasterUnitView } from '../api/master-data-types';
import { UNITS } from '../api/record-resource';
import { useRecordLookup } from '../api/use-record-queries';
import { ActingPlantField, usePlantLabel } from '../components/acting-plant-field';
import { UnitSelect } from '../components/unit-select';
import { blockedOf } from '../plant-equipment/create-outcome';
import { STEP_CLASS, TextAreaField, TextInputField } from '../plant-equipment/form-fields';
import { RecordFacts } from '../plant-equipment/record-facts';
import type { StepCreate } from '../plant-equipment/use-step-create';
import { codeNameLabel } from '@/features/ux-kit/format/code-name';
import { ClassificationFields, CRITICALITY_OPTIONS, MakeFields, STATUS_OPTIONS } from './asset-form';
import type { AssetDraft } from './asset-form-model';

type AssetCreate = StepCreate<AssetDraft, MasterAssetView>;

/** The fields each step holds: a step's Next waits for their checks; a refusal sends the form back to the first step with one. */
export const ASSET_STEP_FIELDS: Readonly<Record<string, readonly string[]>> = {
  identity: ['name', 'code', 'unitId', 'description'],
  classification: ['assetType', 'criticality', 'status'],
  make: ['manufacturer', 'model', 'serialNumber', 'location'],
};

/** the create form proposes the code from the name; the gateway matches on it */
const NEW_CODE_HINT = 'Proposed from the name; change it to the code the gateway sends. Unique in this plant.';

/** The plant, the name and gateway code, the unit and the description. */
function IdentityStep({ form }: { form: AssetCreate }) {
  const { draft, patch, errors } = form;
  return (
    <div className={STEP_CLASS}>
      {/* units belong to the plant: a switch clears the chosen one */}
      <ActingPlantField editable onSwitched={() => patch({ unitId: '' })} />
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
      <UnitSelect id="unitId" label="Production unit" value={draft.unitId} onChange={(unitId) => patch({ unitId })} error={errors.unitId} required triggerClassName="w-72 max-w-full" />
      <TextAreaField id="description" label="Description" value={draft.description} onChange={(description) => patch({ description })} error={errors.description} />
    </div>
  );
}

const labelIn = (options: ReadonlyArray<{ value: string; label: string }>, value: string) => options.find((option) => option.value === value)?.label ?? value;

/** What will be created, as entered. */
function ReviewStep({ draft }: { draft: AssetDraft }) {
  const plant = usePlantLabel();
  const units = useRecordLookup<MasterUnitView>(UNITS, { status: 'active', sort: 'code' });
  const unit = units.items.find((entry) => entry.id === draft.unitId);
  return (
    <RecordFacts
      testId="asset-review"
      facts={[
        { label: 'Plant', value: plant },
        { label: 'Name', value: draft.name.trim() },
        { label: GATEWAY_CODE_LABEL, value: draft.code.trim(), mono: true },
        { label: 'Production unit', value: unit ? codeNameLabel(unit) : '' },
        { label: 'Asset type', value: draft.assetType },
        { label: 'Criticality', value: labelIn(CRITICALITY_OPTIONS, draft.criticality) },
        { label: 'Operating status', value: labelIn(STATUS_OPTIONS, draft.status) },
        { label: 'Manufacturer', value: draft.manufacturer.trim() },
        { label: 'Model', value: draft.model.trim() },
        { label: 'Serial number', value: draft.serialNumber.trim(), mono: true },
        { label: 'Location', value: draft.location.trim() },
        { label: 'Description', value: draft.description.trim(), wide: true },
      ]}
    />
  );
}

/**
 * New asset (owner 14 Dec 2026): identity (plant, name, code, unit, description) → classification → make and location →
 * review; each Next waits for its step's checks.
 */
export function assetCreateSteps(form: AssetCreate): FormStep[] {
  const anyCheck = Object.values(form.checks).find(Boolean) ?? null;
  const fields = { draft: form.draft, errors: form.errors, onChange: form.patch };
  return [
    { key: 'identity', label: 'Identity', content: <IdentityStep form={form} />, blockedReason: blockedOf(ASSET_STEP_FIELDS.identity, form.checks) },
    { key: 'classification', label: 'Classification', content: <div className={STEP_CLASS}><ClassificationFields {...fields} /></div>, blockedReason: blockedOf(ASSET_STEP_FIELDS.classification, form.checks) },
    { key: 'make', label: 'Make & location', content: <div className={STEP_CLASS}><MakeFields {...fields} /></div>, blockedReason: blockedOf(ASSET_STEP_FIELDS.make, form.checks) },
    { key: 'review', label: 'Review', content: <ReviewStep draft={form.draft} />, blockedReason: anyCheck },
  ];
}
