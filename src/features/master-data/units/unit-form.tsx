import type { FormEvent } from 'react';
import { FormPart } from '@/features/ux-kit/form-part';
import { ActingPlantField } from '../components/acting-plant-field';
import { FormActions } from '../components/form-actions';
import { LegacyValues } from '../components/legacy-values';
import { TextField } from '../components/text-field';
import type { FieldErrors } from '../model/field-errors';
import type { UnitDraft } from './unit-form-model';
import { SiteSelect } from './site-select';

export interface UnitFormProps {
  draft: UnitDraft;
  errors: FieldErrors;
  onChange: (patch: Partial<UnitDraft>) => void;
  onSave: () => void;
  saving: boolean;
  /** the draft has unsaved edits */
  dirty?: boolean;
  isNew: boolean;
  /** read-only users and retired units: fields are shown, not editable */
  readOnly: boolean;
  /** Cancel's target: the page the unit was opened from (default: the unit list) */
  cancelTo?: string;
}

const PLANT_HINT = 'The unit is created in this plant, the one selected in the header.';
const CODE_HINT = 'Unique in this plant, e.g. EXT-LINE-3.';
/** Ask 46.1 (a): the code stays editable; the edit form says what a change breaks */
const CODE_EDIT_HINT = `${CODE_HINT} Rate import files name the unit by this code.`;
const LEGACY_HINT = 'Calculations do not use them; rates and ideal times come from production profiles.';

type FieldsProps = Pick<UnitFormProps, 'draft' | 'errors' | 'onChange' | 'readOnly' | 'isNew'>;

/** Part "Unit" (ruling 5): Name · Code; Site · Unit of measure; Description across both columns. */
function UnitPart({ draft, errors, onChange, readOnly, isNew }: FieldsProps) {
  return (
    <FormPart title="Unit">
      <TextField id="name" label="Name" value={draft.name} onChange={(name) => onChange({ name })} error={errors.name} required asText={readOnly} maxLength={255} />
      <TextField id="code" label="Code" value={draft.code} onChange={(code) => onChange({ code })} error={errors.code} hint={isNew ? CODE_HINT : CODE_EDIT_HINT} required asText={readOnly} maxLength={50} />
      <SiteSelect value={draft.siteId} onChange={(siteId) => onChange({ siteId })} asText={readOnly} />
      <TextField id="unitOfMeasure" label="Unit of measure" value={draft.unitOfMeasure} onChange={(unitOfMeasure) => onChange({ unitOfMeasure })} placeholder="e.g. t" asText={readOnly} maxLength={50} />
      <div className="sm:col-span-2">
        <TextField id="description" label="Description" value={draft.description} onChange={(description) => onChange({ description })} multiline asText={readOnly} />
      </div>
    </FormPart>
  );
}

/** The folded legacy values (DECISIONS 3.4), their sentence as the hint inside. */
function LegacyPart({ draft, errors, onChange, readOnly }: Omit<FieldsProps, 'isNew'>) {
  return (
    <LegacyValues hint={LEGACY_HINT}>
      <TextField id="capacity" label="Capacity" value={draft.capacity} onChange={(capacity) => onChange({ capacity })} error={errors.capacity} inputMode="decimal" asText={readOnly} />
      <TextField
        id="idealCycleTime"
        label="Ideal cycle time (seconds per unit)"
        value={draft.idealCycleTimeSeconds}
        onChange={(idealCycleTimeSeconds) => onChange({ idealCycleTimeSeconds })}
        error={errors.idealCycleTimeSeconds}
        inputMode="decimal"
        asText={readOnly}
      />
    </LegacyValues>
  );
}

/**
 * The unit form (page 46 rulings 4–6, 12): on a new unit a first part with the selected plant, untitled because its one
 * field is labelled "Plant" (UI review 46.6), its sentence as the hint; then "Unit" and the folded legacy values;
 * "Create" / "Save changes" and Cancel at the card's foot. A unit never moves plant, so the edit form has no plant line.
 * The form spans the card, as the asset form does (owner D27, UI review 46.5).
 */
export function UnitForm({ draft, errors, onChange, onSave, saving, dirty, isNew, readOnly, cancelTo = '/master-data/units' }: UnitFormProps) {
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSave();
  };
  return (
    <form onSubmit={submit} className="space-y-4" noValidate aria-label={isNew ? 'Create production unit' : 'Edit production unit'}>
      {isNew && (
        <FormPart>
          {/* sites belong to the plant: a switch clears the chosen one */}
          <ActingPlantField editable={!readOnly} onSwitched={() => onChange({ siteId: '' })} hint={PLANT_HINT} />
        </FormPart>
      )}
      <UnitPart draft={draft} errors={errors} onChange={onChange} readOnly={readOnly} isNew={isNew} />
      <LegacyPart draft={draft} errors={errors} onChange={onChange} readOnly={readOnly} />
      {!readOnly && <FormActions isNew={isNew} saving={saving} dirty={dirty} cancelTo={cancelTo} busyWords />}
    </form>
  );
}
