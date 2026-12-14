import { Input } from '@/features/ux-kit/controls/input';
import { CAPACITY_MODELS, RATE_TIMEBASES, type ProfileView } from '@/api/v2/types/profiles';
import { CAPACITY_MODEL_LABELS, labelOf, RATE_TIMEBASE_LABELS } from '@/features/ux-kit/labels';
import { RecordFacts, type RecordFact } from '@/features/master-data/plant-equipment/record-facts';
import { PlantTimeRange } from '@/features/ux-kit/plant-time-range';
import { plantLocalToUtc } from '@/lib/dates';
import { FormField } from '../components/form-field';
import { NativeSelect } from '../components/native-select';
import { PlantDateTimeField } from '../components/plant-date-time-field';
import type { PlanningRefs } from '../hooks/use-planning-refs';
import type { ProfileFormState } from '../hooks/use-profile-form';
import { operatingModeLabel } from '../model/plan-labels';

const TIMEBASE_OPTIONS = RATE_TIMEBASES.map((value) => ({ value, label: RATE_TIMEBASE_LABELS[value] }));
const CAPACITY_OPTIONS = CAPACITY_MODELS.map((value) => ({ value, label: CAPACITY_MODEL_LABELS[value] }));
const ROW = 'flex flex-wrap items-start gap-3';

/** What a step of the profile form reads: the form state and the plant's units, products and clock. */
export interface ProfilePartProps {
  form: ProfileFormState;
  refs: PlanningRefs;
}

/** Step "Profile": unit, product and operating mode; a new profile only (a draft keeps its key, page 53 ruling 16). */
export function ProfileKeyPart({ form, refs }: ProfilePartProps) {
  const { values, set, fieldError } = form;
  return (
    <div className={ROW}>
      <FormField id="unitId" label="Unit" error={fieldError('unitId')} required className="w-60">
        <NativeSelect id="unitId" size="form" value={values.unitId} options={refs.unitOptions} placeholder="Choose a unit" onChange={(v) => set('unitId', v)} invalid={!!fieldError('unitId')} />
      </FormField>
      <FormField id="productId" label="Product" error={fieldError('productId')} required className="w-60">
        <NativeSelect id="productId" size="form" value={values.productId} options={refs.productOptions} placeholder="Choose a product" onChange={(v) => set('productId', v)} invalid={!!fieldError('productId')} />
      </FormField>
      <FormField id="operatingMode" label="Operating mode" error={fieldError('operatingMode')} required className="w-44">
        <Input id="operatingMode" title="1–64 letters, digits, _ . or -" value={values.operatingMode} onChange={(e) => set('operatingMode', e.target.value)} />
      </FormField>
    </div>
  );
}

/** Step "Rates": the quantity unit and timebase of every rate of the profile, and the capacity model. */
export function RatesPart({ form }: Pick<ProfilePartProps, 'form'>) {
  const { values, set, fieldError } = form;
  return (
    <div className={ROW}>
      <FormField id="quantityUom" label="Quantity unit" required error={fieldError('quantityUom')} className="w-28">
        <Input id="quantityUom" placeholder="t" title="The unit of every rate of this profile, e.g. t" value={values.quantityUom} onChange={(e) => set('quantityUom', e.target.value)} />
      </FormField>
      <FormField id="rateTimebase" label="Rate timebase" required error={fieldError('rateTimebase')} className="w-36">
        <NativeSelect id="rateTimebase" size="form" value={values.rateTimebase} options={TIMEBASE_OPTIONS} placeholder="Choose" onChange={(v) => set('rateTimebase', v as typeof values.rateTimebase)} invalid={!!fieldError('rateTimebase')} />
      </FormField>
      <FormField id="capacityModel" label="Capacity model" className="w-52">
        <NativeSelect id="capacityModel" size="form" value={values.capacityModel} options={CAPACITY_OPTIONS} onChange={(v) => set('capacityModel', v as typeof values.capacityModel)} />
      </FormField>
    </div>
  );
}

/** Step "Validity": from (required) and to (exclusive, optional; the version stops just before it). */
export function ValidityPart({ form, refs }: ProfilePartProps) {
  const { values, set, fieldError } = form;
  return (
    <div className={ROW}>
      <PlantDateTimeField id="effectiveFrom" label="Effective from" required value={values.effectiveFrom} timezone={refs.timezone} error={fieldError('effectiveFrom')} onChange={(v) => set('effectiveFrom', v)} />
      <div title="The version stops just before this time; empty while open-ended.">
        <PlantDateTimeField id="effectiveTo" label="Effective to" value={values.effectiveTo} timezone={refs.timezone} error={fieldError('effectiveTo')} onChange={(v) => set('effectiveTo', v)} />
      </div>
    </div>
  );
}

/** Step "Review": what is about to be saved, as label + value rows; the key of an edited draft from the version itself. */
export function ReviewPart({ form, refs, profile }: ProfilePartProps & { profile: ProfileView | null }) {
  const { values } = form;
  const key = profile ?? values;
  const facts: RecordFact[] = [
    { label: 'Unit', value: key.unitId ? refs.unitName(key.unitId) : '' },
    { label: 'Product', value: key.productId ? refs.productName(key.productId) : '' },
    { label: 'Operating mode', value: operatingModeLabel(key.operatingMode) },
    { label: 'Quantity unit', value: values.quantityUom.trim() },
    { label: 'Rate timebase', value: values.rateTimebase ? labelOf(RATE_TIMEBASE_LABELS, values.rateTimebase) : '' },
    { label: 'Capacity model', value: labelOf(CAPACITY_MODEL_LABELS, values.capacityModel) },
    {
      label: 'Effective',
      value: <PlantTimeRange short from={plantLocalToUtc(values.effectiveFrom, refs.timezone)} to={values.effectiveTo ? plantLocalToUtc(values.effectiveTo, refs.timezone) : null} tz={refs.timezone} />,
    },
  ];
  return <RecordFacts facts={facts} testId="profile-review" />;
}
