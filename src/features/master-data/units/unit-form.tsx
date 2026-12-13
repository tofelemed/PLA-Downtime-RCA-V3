import type { FormEvent } from 'react';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { FormPart } from '@/features/ux-kit/form-part';
import { GATEWAY_CODE_LABEL, nameWithFollowingCode, needsTypedCode, TYPE_GATEWAY_CODE_HINT } from '@/features/ux-kit/format/gateway-code';
import { ActingPlantField } from '../components/acting-plant-field';
import { FormActions } from '../components/form-actions';
import { TextField } from '../components/text-field';
import type { FieldErrors } from '../model/field-errors';
import type { UnitDraft } from './unit-form-model';
import { PlantTotalChange } from './plant-total-change';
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
  /** the saved unit's id: its plant-total setting changes through an approved request (P5 review I7) */
  unitId?: string;
}

const PLANT_HINT = 'The unit is created in this plant, the one selected in the header.';
const CODE_HINT = 'Unique in this plant, e.g. EXT-LINE-3.';
/** the create form proposes the code from the name; the gateway matches on it */
const NEW_CODE_HINT = 'Proposed from the name; change it to the code the gateway sends. Unique in this plant.';
/** Ask 46.1 (a): the code stays editable; the edit form says what a change breaks */
const CODE_EDIT_HINT = `${CODE_HINT} Rate import files name the unit by this code.`;
const PLANT_TOTAL_HINT = 'Turn off for units whose output another unit measures again, such as a reactor feeding an extruder.';

type FieldsProps = Pick<UnitFormProps, 'draft' | 'errors' | 'onChange' | 'readOnly' | 'isNew' | 'unitId'>;

/**
 * Part "Unit" (ruling 5): Name · Code; Site; Description across both columns. The quantity unit, rates and ideal
 * times belong to the unit's production profiles (6.4c), so the unit has no such field.
 */
function UnitPart({ draft, errors, onChange, readOnly, isNew, unitId }: FieldsProps) {
  return (
    <FormPart title="Unit">
      <TextField id="name" label="Name" value={draft.name} onChange={(name) => onChange(isNew ? nameWithFollowingCode(draft, name) : { name })} error={errors.name} required asText={readOnly} maxLength={255} />
      <TextField id="code" label={isNew ? GATEWAY_CODE_LABEL : 'Code'} value={draft.code} onChange={(code) => onChange({ code })} error={errors.code} hint={isNew ? (needsTypedCode(draft) ? TYPE_GATEWAY_CODE_HINT : NEW_CODE_HINT) : CODE_EDIT_HINT} required asText={readOnly} maxLength={50} />
      <SiteSelect value={draft.siteId} onChange={(siteId) => onChange({ siteId })} asText={readOnly} />
      <div className="sm:col-span-2">
        <TextField id="description" label="Description" value={draft.description} onChange={(description) => onChange({ description })} multiline asText={readOnly} />
      </div>
      {isNew || !unitId ? (
        <PlantTotalSwitch checked={draft.countsInPlantTotal} onChange={(countsInPlantTotal) => onChange({ countsInPlantTotal })} readOnly={readOnly} />
      ) : (
        <PlantTotalChange unitId={unitId} counts={draft.countsInPlantTotal} readOnly={readOnly} />
      )}
    </FormPart>
  );
}

/** F01 (5.7b): "Counts in plant total" on a new unit — off for a unit whose losses a downstream unit already shows. */
function PlantTotalSwitch({ checked, onChange, readOnly }: { checked: boolean; onChange: (next: boolean) => void; readOnly: boolean }) {
  return (
    <div className="space-y-1 sm:col-span-2">
      <div className="flex min-h-10 items-center gap-2">
        <Switch id="countsInPlantTotal" checked={checked} onCheckedChange={onChange} disabled={readOnly} aria-describedby="countsInPlantTotal-hint" />
        <Label htmlFor="countsInPlantTotal">Counts in plant total</Label>
      </div>
      <p id="countsInPlantTotal-hint" className="text-xs text-muted-foreground">
        {PLANT_TOTAL_HINT}
      </p>
    </div>
  );
}

/**
 * The unit form (page 46 rulings 4–6, 12): on a new unit a first part with the selected plant, untitled because its one
 * field is labelled "Plant" (UI review 46.6), its sentence as the hint; then "Unit";
 * "Create" / "Save changes" and Cancel at the card's foot. A unit never moves plant, so the edit form has no plant line.
 * The form spans the card, as the asset form does (owner D27, UI review 46.5).
 */
export function UnitForm({ draft, errors, onChange, onSave, saving, dirty, isNew, readOnly, cancelTo = '/master-data/units', unitId }: UnitFormProps) {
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
      <UnitPart draft={draft} errors={errors} onChange={onChange} readOnly={readOnly} isNew={isNew} unitId={unitId} />
      {!readOnly && <FormActions isNew={isNew} saving={saving} dirty={dirty} cancelTo={cancelTo} busyWords />}
    </form>
  );
}
