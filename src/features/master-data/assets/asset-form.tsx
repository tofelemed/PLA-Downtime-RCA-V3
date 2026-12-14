import type { FormEvent } from 'react';
import { FormPart } from '@/features/ux-kit/form-part';
import { ASSET_CRITICALITY_LABELS, ASSET_STATUS_LABELS, ASSET_STATUS_OPTIONS, ASSET_TYPE_OPTIONS } from '@/features/ux-kit/labels';
import { UnitSelect } from '../components/unit-select';
import type { FieldErrors } from '../model/field-errors';
import { EditFormButtons } from '../plant-equipment/edit-form-buttons';
import { ChoiceSelectField, EDIT_FIELDS_CLASS, TextAreaField, TextInputField } from '../plant-equipment/form-fields';
import type { AssetDraft } from './asset-form-model';

export const TYPE_OPTIONS = ASSET_TYPE_OPTIONS.map((value) => ({ value, label: value }));
export const STATUS_OPTIONS = ASSET_STATUS_OPTIONS.map((value) => ({ value, label: ASSET_STATUS_LABELS[value] }));
export const CRITICALITY_OPTIONS = Object.entries(ASSET_CRITICALITY_LABELS).map(([value, label]) => ({ value, label }));

export interface AssetFieldsProps {
  draft: AssetDraft;
  errors: FieldErrors;
  onChange: (patch: Partial<AssetDraft>) => void;
}

/** Asset type, criticality and operating status, each as wide as its choices. */
export function ClassificationFields({ draft, onChange }: AssetFieldsProps) {
  return (
    <>
      <ChoiceSelectField id="assetType" label="Asset type" value={draft.assetType} onChange={(assetType) => onChange({ assetType })} options={TYPE_OPTIONS} />
      <ChoiceSelectField id="criticality" label="Criticality" value={draft.criticality} onChange={(criticality) => onChange({ criticality })} options={CRITICALITY_OPTIONS} />
      <ChoiceSelectField id="status" label="Operating status" value={draft.status} onChange={(status) => onChange({ status })} options={STATUS_OPTIONS} />
    </>
  );
}

/** Manufacturer, model, serial number and location. */
export function MakeFields({ draft, errors, onChange }: AssetFieldsProps) {
  return (
    <>
      <TextInputField id="manufacturer" label="Manufacturer" value={draft.manufacturer} onChange={(manufacturer) => onChange({ manufacturer })} error={errors.manufacturer} widthClass="w-56" />
      <TextInputField id="model" label="Model" value={draft.model} onChange={(model) => onChange({ model })} error={errors.model} widthClass="w-56" />
      <TextInputField id="serialNumber" label="Serial number" value={draft.serialNumber} onChange={(serialNumber) => onChange({ serialNumber })} error={errors.serialNumber} widthClass="w-48" mono />
      <TextInputField id="location" label="Location" value={draft.location} onChange={(location) => onChange({ location })} error={errors.location} widthClass="w-56" />
    </>
  );
}

export interface AssetFormProps extends AssetFieldsProps {
  onSave: () => void;
  saving: boolean;
  /** the draft has unsaved edits: "Save changes" waits for one */
  dirty: boolean;
  onCancel: () => void;
}

/**
 * The asset's edit form in the Details card (owner 14 Dec 2026): Identity, Classification, Make and location, each field
 * sized to its content; the description across; Cancel and Save changes at the foot. An asset never moves plant.
 */
export function AssetForm({ draft, errors, onChange, onSave, saving, dirty, onCancel }: AssetFormProps) {
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSave();
  };
  const fields = { draft, errors, onChange };
  return (
    <form onSubmit={submit} className="space-y-4" noValidate aria-label="Edit asset">
      <FormPart title="Identity">
        <div className={`${EDIT_FIELDS_CLASS} sm:col-span-2`}>
          <TextInputField id="name" label="Name" value={draft.name} onChange={(name) => onChange({ name })} error={errors.name} required widthClass="w-80" />
          <TextInputField id="code" label="Code" value={draft.code} onChange={(code) => onChange({ code })} error={errors.code} hint="Unique in this plant." required widthClass="w-48" mono />
          <UnitSelect id="unitId" label="Production unit" value={draft.unitId} onChange={(unitId) => onChange({ unitId })} error={errors.unitId} required triggerClassName="w-72 max-w-full" />
        </div>
        <div className="sm:col-span-2">
          <TextAreaField id="description" label="Description" value={draft.description} onChange={(description) => onChange({ description })} error={errors.description} />
        </div>
      </FormPart>
      <FormPart title="Classification">
        <div className={`${EDIT_FIELDS_CLASS} sm:col-span-2`}>
          <ClassificationFields {...fields} />
        </div>
      </FormPart>
      <FormPart title="Make and location">
        <div className={`${EDIT_FIELDS_CLASS} sm:col-span-2`}>
          <MakeFields {...fields} />
        </div>
      </FormPart>
      <EditFormButtons saving={saving} dirty={dirty} onCancel={onCancel} reasonId="asset-form-reason" />
    </form>
  );
}
