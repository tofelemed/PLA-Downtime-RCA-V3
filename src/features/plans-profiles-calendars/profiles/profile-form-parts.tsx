import { Input } from '@/features/ux-kit/controls/input';
import { CAPACITY_MODELS, RATE_TIMEBASES } from '@/api/v2/types/profiles';
import { FormPart } from '@/features/ux-kit/form-part';
import { CAPACITY_MODEL_LABELS, RATE_TIMEBASE_LABELS } from '@/features/ux-kit/labels';
import { FormField } from '../components/form-field';
import { NativeSelect } from '../components/native-select';
import { PlantDateTimeField } from '../components/plant-date-time-field';
import type { PlanningRefs } from '../hooks/use-planning-refs';
import type { ProfileFormValues } from '../model/profile-form';

const TIMEBASE_OPTIONS = RATE_TIMEBASES.map((value) => ({ value, label: RATE_TIMEBASE_LABELS[value] }));
const CAPACITY_OPTIONS = CAPACITY_MODELS.map((value) => ({ value, label: CAPACITY_MODEL_LABELS[value] }));

/** The values, the setter and the field errors a part of the profile form reads (page 53 ruling 16). */
export interface ProfilePartProps {
  values: ProfileFormValues;
  refs: PlanningRefs;
  set: <K extends keyof ProfileFormValues>(key: K, value: ProfileFormValues[K]) => void;
  fieldError: (key: string) => string | undefined;
}

/** "Profile": unit, product and operating mode; a new profile only (a draft keeps its key, page 53 ruling 16). */
export function ProfileKeyPart({ values, refs, set, fieldError }: ProfilePartProps) {
  return (
    <FormPart title="Profile">
      <FormField id="unitId" label="Unit" error={fieldError('unitId')} required>
        <NativeSelect id="unitId" size="form" value={values.unitId} options={refs.unitOptions} placeholder="Choose a unit" onChange={(v) => set('unitId', v)} invalid={!!fieldError('unitId')} />
      </FormField>
      <FormField id="productId" label="Product" error={fieldError('productId')} required>
        <NativeSelect id="productId" size="form" value={values.productId} options={refs.productOptions} placeholder="Choose a product" onChange={(v) => set('productId', v)} invalid={!!fieldError('productId')} />
      </FormField>
      <FormField id="operatingMode" label="Operating mode" error={fieldError('operatingMode')} required>
        <Input id="operatingMode" value={values.operatingMode} onChange={(e) => set('operatingMode', e.target.value)} />
      </FormField>
    </FormPart>
  );
}

/** "Rates": the quantity unit and timebase of every rate of the profile, and the capacity model. */
export function RatesPart({ values, set, fieldError }: ProfilePartProps) {
  return (
    <FormPart title="Rates">
      <FormField id="quantityUom" label="Quantity unit" required error={fieldError('quantityUom')} hint="The unit of every rate of this profile, e.g. t.">
        <Input id="quantityUom" placeholder="e.g. t" value={values.quantityUom} onChange={(e) => set('quantityUom', e.target.value)} />
      </FormField>
      <FormField id="rateTimebase" label="Rate timebase" required error={fieldError('rateTimebase')}>
        <NativeSelect id="rateTimebase" size="form" value={values.rateTimebase} options={TIMEBASE_OPTIONS} placeholder="Choose" onChange={(v) => set('rateTimebase', v as ProfileFormValues['rateTimebase'])} invalid={!!fieldError('rateTimebase')} />
      </FormField>
      <FormField id="capacityModel" label="Capacity model">
        <NativeSelect id="capacityModel" size="form" value={values.capacityModel} options={CAPACITY_OPTIONS} onChange={(v) => set('capacityModel', v as ProfileFormValues['capacityModel'])} />
      </FormField>
    </FormPart>
  );
}

/** "Validity": from (required) and to (exclusive, optional). */
export function ValidityPart({ values, refs, set, fieldError }: ProfilePartProps) {
  return (
    <FormPart title="Validity">
      <PlantDateTimeField id="effectiveFrom" label="Effective from" required value={values.effectiveFrom} timezone={refs.timezone} error={fieldError('effectiveFrom')} onChange={(v) => set('effectiveFrom', v)} />
      <PlantDateTimeField id="effectiveTo" label="Effective to" hint="The version stops just before this time; leave it empty while open-ended." value={values.effectiveTo} timezone={refs.timezone} error={fieldError('effectiveTo')} onChange={(v) => set('effectiveTo', v)} />
    </FormPart>
  );
}
