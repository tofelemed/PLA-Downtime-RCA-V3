import type { FormEvent } from 'react';
import { FormPart } from '@/features/ux-kit/form-part';
import { GATEWAY_CODE_LABEL, nameWithFollowingCode, needsTypedCode, TYPE_GATEWAY_CODE_HINT } from '@/features/ux-kit/format/gateway-code';
import { ASSET_CRITICALITY_LABELS, ASSET_STATUS_LABELS, ASSET_STATUS_OPTIONS, ASSET_TYPE_OPTIONS } from '@/features/ux-kit/labels';
import { ActingPlantField } from '../components/acting-plant-field';
import { ChoiceField } from '../components/choice-field';
import { FormActions } from '../components/form-actions';
import { TextField } from '../components/text-field';
import { UnitSelect } from '../components/unit-select';
import type { FieldErrors } from '../model/field-errors';
import type { AssetDraft } from './asset-form-model';

export interface AssetFormProps {
  draft: AssetDraft;
  errors: FieldErrors;
  onChange: (patch: Partial<AssetDraft>) => void;
  onSave: () => void;
  saving: boolean;
  /** the draft has unsaved edits */
  dirty?: boolean;
  isNew: boolean;
  readOnly: boolean;
  /** Cancel's target: the page the asset was opened from (default: the asset list) */
  cancelTo?: string;
}

const TYPE_OPTIONS = ASSET_TYPE_OPTIONS.map((value) => ({ value, label: value }));
const STATUS_OPTIONS = ASSET_STATUS_OPTIONS.map((value) => ({ value, label: ASSET_STATUS_LABELS[value] }));
const CRITICALITY_OPTIONS = Object.entries(ASSET_CRITICALITY_LABELS).map(([value, label]) => ({ value, label }));

/** the create form proposes the code from the name; the gateway matches on it */
const NEW_CODE_HINT = 'Proposed from the name; change it to the code the gateway sends. Unique in this plant.';

type TextOptions = { hint?: string; required?: boolean; multiline?: boolean };
type Options = ReadonlyArray<{ value: string; label: string }>;

/**
 * The asset's fields in titled parts (page 47 ruling 11): Identity (the plant first on create, read-only after the unit on
 * an existing asset), Classification, an untitled part with the description, Make and location; 40 px controls, two
 * aligned columns from 640 px, Create / Save changes and Cancel at the foot.
 */
export function AssetForm({ draft, errors, onChange, onSave, saving, dirty, isNew, readOnly, cancelTo = '/master-data/assets' }: AssetFormProps) {
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSave();
  };
  const text = (id: keyof AssetDraft, label: string, extra: TextOptions = {}) => (
    <TextField id={id} label={label} value={draft[id]} onChange={(value) => onChange({ [id]: value })} error={errors[id]} asText={readOnly} {...extra} />
  );
  const choice = (id: 'assetType' | 'criticality' | 'status', label: string, options: Options) => (
    <ChoiceField id={id} label={label} value={draft[id]} onChange={(value) => onChange({ [id]: value })} options={options} asText={readOnly} />
  );
  // units belong to the plant: a switch clears the chosen one
  const plant = <ActingPlantField editable={isNew && !readOnly} onSwitched={() => onChange({ unitId: '' })} />;
  return (
    <form onSubmit={submit} className="space-y-4" noValidate aria-label={isNew ? 'Create asset' : 'Edit asset'}>
      <FormPart title="Identity">
        {isNew && plant}
        {isNew ? (
          <TextField id="name" label="Name" value={draft.name} onChange={(name) => onChange(nameWithFollowingCode(draft, name))} error={errors.name} required />
        ) : (
          text('name', 'Name', { required: true })
        )}
        {text('code', isNew ? GATEWAY_CODE_LABEL : 'Code', { required: true, hint: isNew ? (needsTypedCode(draft) ? TYPE_GATEWAY_CODE_HINT : NEW_CODE_HINT) : 'Unique in this plant.' })}
        <UnitSelect id="unitId" label="Production unit" value={draft.unitId} onChange={(unitId) => onChange({ unitId })} error={errors.unitId} required asText={readOnly} />
        {!isNew && plant}
      </FormPart>
      <FormPart title="Classification">
        {choice('assetType', 'Asset type', TYPE_OPTIONS)}
        {choice('criticality', 'Criticality', CRITICALITY_OPTIONS)}
        {choice('status', 'Operating status', STATUS_OPTIONS)}
      </FormPart>
      <FormPart>
        <div className="sm:col-span-2">{text('description', 'Description', { multiline: true })}</div>
      </FormPart>
      <FormPart title="Make and location">
        {text('manufacturer', 'Manufacturer')}
        {text('model', 'Model')}
        {text('serialNumber', 'Serial number')}
        {text('location', 'Location')}
      </FormPart>
      {!readOnly && <FormActions isNew={isNew} saving={saving} dirty={dirty} cancelTo={cancelTo} />}
    </form>
  );
}
