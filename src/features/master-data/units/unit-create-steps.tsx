import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { GATEWAY_CODE_LABEL, nameWithFollowingCode, needsTypedCode, TYPE_GATEWAY_CODE_HINT } from '@/features/ux-kit/format/gateway-code';
import type { FormStep } from '@/features/ux-kit/step-form';
import { ActingPlantField, usePlantLabel } from '../components/acting-plant-field';
import type { MasterUnitView } from '../api/master-data-types';
import { blockedOf } from '../plant-equipment/create-outcome';
import { STEP_CLASS, TextAreaField, TextInputField } from '../plant-equipment/form-fields';
import { RecordFacts } from '../plant-equipment/record-facts';
import type { StepCreate } from '../plant-equipment/use-step-create';
import type { UnitDraft } from './unit-form-model';
import { SiteSelect, useSiteFact } from './site-select';

type UnitCreate = StepCreate<UnitDraft, MasterUnitView>;

/** The fields each step holds: a step's Next waits for their checks; a refusal sends the form back to the first step with one. */
export const UNIT_STEP_FIELDS: Readonly<Record<string, readonly string[]>> = {
  unit: ['name', 'code', 'description'],
  site: ['siteId', 'countsInPlantTotal'],
};

const PLANT_HINT = 'The unit is created in this plant, the one selected in the header.';
/** the create form proposes the code from the name; the gateway matches on it */
const NEW_CODE_HINT = 'Proposed from the name; change it to the code the gateway sends. Unique in this plant.';
const PLANT_TOTAL_HINT = 'Turn off for units whose output another unit measures again, such as a reactor feeding an extruder.';

/** Plant, name, gateway code and description. */
function UnitStep({ form }: { form: UnitCreate }) {
  const { draft, patch, errors } = form;
  return (
    <div className={STEP_CLASS}>
      {/* sites belong to the plant: a switch clears the chosen one */}
      <ActingPlantField editable onSwitched={() => patch({ siteId: '' })} hint={PLANT_HINT} />
      <TextInputField id="name" label="Name" value={draft.name} onChange={(name) => patch(nameWithFollowingCode(draft, name))} error={errors.name} required maxLength={255} widthClass="w-80" />
      <TextInputField
        id="code"
        label={GATEWAY_CODE_LABEL}
        value={draft.code}
        onChange={(code) => patch({ code })}
        error={errors.code}
        hint={NEW_CODE_HINT}
        placeholder={needsTypedCode(draft) ? TYPE_GATEWAY_CODE_HINT : undefined}
        required
        maxLength={50}
        widthClass="w-64"
        mono
      />
      <TextAreaField id="description" label="Description" value={draft.description} onChange={(description) => patch({ description })} />
    </div>
  );
}

/** F01 (5.7b): "Counts in plant total", off for a unit whose losses a downstream unit already shows; the rule on hover. */
function PlantTotalSwitch({ checked, onChange }: { checked: boolean; onChange: (next: boolean) => void }) {
  return (
    <div className="flex min-h-8 items-center gap-2" title={PLANT_TOTAL_HINT}>
      <Switch id="countsInPlantTotal" checked={checked} onCheckedChange={onChange} />
      <Label htmlFor="countsInPlantTotal">Counts in plant total</Label>
    </div>
  );
}

/** The site (its zone and production day on hover) and the plant total. */
function SiteStep({ form }: { form: UnitCreate }) {
  return (
    <div className={STEP_CLASS}>
      <SiteSelect value={form.draft.siteId} onChange={(siteId) => form.patch({ siteId })} />
      <PlantTotalSwitch checked={form.draft.countsInPlantTotal} onChange={(countsInPlantTotal) => form.patch({ countsInPlantTotal })} />
    </div>
  );
}

/** What will be created, as entered. */
function ReviewStep({ draft }: { draft: UnitDraft }) {
  const plant = usePlantLabel();
  const site = useSiteFact(draft.siteId);
  return (
    <RecordFacts
      testId="unit-review"
      facts={[
        { label: 'Plant', value: plant },
        { label: 'Name', value: draft.name.trim() },
        { label: GATEWAY_CODE_LABEL, value: draft.code.trim(), mono: true },
        { label: site.label, value: site.value },
        { label: 'Counts in plant total', value: draft.countsInPlantTotal ? 'Yes' : 'No' },
        { label: 'Description', value: draft.description.trim(), wide: true },
      ]}
    />
  );
}

/** New unit (owner 14 Dec 2026): the unit → its site and plant total → review; each Next waits for its step's checks. */
export function unitCreateSteps(form: UnitCreate): FormStep[] {
  const anyCheck = Object.values(form.checks).find(Boolean) ?? null;
  return [
    { key: 'unit', label: 'Unit', content: <UnitStep form={form} />, blockedReason: blockedOf(UNIT_STEP_FIELDS.unit, form.checks) },
    { key: 'site', label: 'Site & plant total', content: <SiteStep form={form} />, blockedReason: blockedOf(UNIT_STEP_FIELDS.site, form.checks) },
    { key: 'review', label: 'Review', content: <ReviewStep draft={form.draft} />, blockedReason: anyCheck },
  ];
}
