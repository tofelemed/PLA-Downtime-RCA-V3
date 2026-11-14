import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { DateTimeInput } from '@/features/ux-kit/date-inputs';
import { INTERPOLATION_LABELS, SIGNAL_TIMEBASE_LABELS, RESET_POLICY_LABELS, SIGNAL_TYPE_LABELS } from '@/features/ux-kit/labels';
import { FormPart } from '@/features/ux-kit/form-part';
import { Field } from '../components/field';
import { NativeSelect } from '../components/native-select';
import { useMappingTargets } from '../hooks/use-mapping-targets';
import type { SignalForm, SignalFormErrors } from '../model/signal-form';

export interface SignalFormFieldsProps {
  form: SignalForm;
  sourceKeyHint?: string;
  errors: SignalFormErrors;
  timezone: string;
  onChange: (patch: Partial<SignalForm>) => void;
}

const optionsOf = (labels: Readonly<Record<string, string>>) => Object.entries(labels).map(([value, label]) => ({ value, label }));
const TYPES = optionsOf(SIGNAL_TYPE_LABELS);
const TIMEBASES = optionsOf(SIGNAL_TIMEBASE_LABELS);
const INTERPOLATIONS = optionsOf(INTERPOLATION_LABELS);
const RESETS = optionsOf(RESET_POLICY_LABELS);

type TextKey = { [K in keyof SignalForm]: SignalForm[K] extends string ? K : never }[keyof SignalForm];

function TextField({ name, label, hint, props }: { name: TextKey; label: string; hint?: string; props: SignalFormFieldsProps }) {
  const id = `signal-${name}`;
  return (
    <Field id={id} label={label} error={props.errors[name]} hint={hint}>
      <Input id={id} data-testid={id} value={props.form[name]} onChange={(event) => props.onChange({ [name]: event.target.value })} />
    </Field>
  );
}

function Check({ id, label, checked, onChange }: { id: string; label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <div className="flex items-center gap-2 sm:col-span-2">
      <Checkbox id={id} checked={checked} onCheckedChange={(next) => onChange(next === true)} />
      <Label htmlFor={id}>{label}</Label>
    </div>
  );
}

/** Which signal and where it comes from. */
function SignalPart(props: SignalFormFieldsProps) {
  const { form, errors, onChange } = props;
  const units = useMappingTargets('unit');
  return (
    <FormPart title="Signal">
      <TextField name="name" label="Name" props={props} />
      <Field id="signal-unit" label="Production unit" error={errors.unitId}>
        <NativeSelect id="signal-unit" testId="signal-unit" size="form" value={form.unitId} placeholder={units.isLoading ? 'Loading…' : 'Choose a unit'} options={units.options} onChange={(unitId) => onChange({ unitId })} />
      </Field>
      <TextField name="sourceKey" label="Source stream id" hint={props.sourceKeyHint ?? 'The source identifier of this signal (PI WebId or the MQTT message signal field).'} props={props} />
      <TextField name="sourcePath" label="Source path (optional, for reference)" props={props} />
      <Check id="signal-authority" label="Authoritative source for this unit's output" checked={form.isAuthority} onChange={(isAuthority) => onChange({ isAuthority })} />
    </FormPart>
  );
}

/** Kind of measurement, its unit, and how samples join up. */
function MeasurementPart(props: SignalFormFieldsProps) {
  const { form, errors, onChange } = props;
  const timed = form.semanticType === 'rate' || form.semanticType === 'counter';
  const counter = form.semanticType === 'counter';
  const uomHint = form.semanticType === 'rate' ? 'Enter the incoming rate unit (e.g. t/h) and matching time base (per hour). Integration produces tonnes; mismatched time bases are refused.' : 'Enter the incoming sample unit (e.g. t for a counter). State tokens need no quantity unit.';
  return (
    <FormPart title="Measurement">
      <Field id="signal-type" label="Kind of measurement">
        <NativeSelect id="signal-type" testId="signal-type" size="form" value={form.semanticType} options={TYPES} onChange={(semanticType) => onChange({ semanticType })} />
      </Field>
      <TextField name="canonicalUom" label="Unit of measure (e.g. t, t/h)" hint={uomHint} props={props} />
      {timed && (
        <Field id="signal-timebase" label="Time base" error={errors.rateTimebase}>
          <NativeSelect id="signal-timebase" size="form" value={form.rateTimebase} options={TIMEBASES} onChange={(rateTimebase) => onChange({ rateTimebase })} />
        </Field>
      )}
      <Field id="signal-interpolation" label="Between samples">
        <NativeSelect id="signal-interpolation" size="form" value={form.interpolation} options={INTERPOLATIONS} onChange={(interpolation) => onChange({ interpolation })} />
      </Field>
      <TextField name="maxGapSeconds" label="Longest gap bridged (seconds)" props={props} />
      {counter && (
        <Field id="signal-reset" label="Counter resets">
          <NativeSelect id="signal-reset" size="form" value={form.resetPolicy} options={RESETS} onChange={(resetPolicy) => onChange({ resetPolicy })} />
        </Field>
      )}
      {counter && <TextField name="rolloverModulus" label="Rollover value (optional)" props={props} />}
    </FormPart>
  );
}

/** What a credible sample is. */
function PlausibilityPart(props: SignalFormFieldsProps) {
  const { form, onChange } = props;
  return (
    <FormPart title="Plausibility">
      <TextField name="expectedMin" label="Lowest credible value (optional)" props={props} />
      <TextField name="expectedMax" label="Highest credible value (optional)" props={props} />
      <TextField name="cadenceSeconds" label="Expected sample interval, seconds (optional)" props={props} />
      <Check id="signal-uncertain" label="Use uncertain samples (questionable or substituted)" checked={form.acceptUncertain} onChange={(acceptUncertain) => onChange({ acceptUncertain })} />
    </FormPart>
  );
}

/**
 * The signal form in titled parts (page 56 ruling 19): Signal · Measurement · Plausibility · Validity, every field,
 * hint and validation kept, 40 px controls.
 */
export function SignalFormFields(props: SignalFormFieldsProps) {
  const { form, timezone, onChange } = props;
  return (
    <div className="space-y-4">
      <SignalPart {...props} />
      <MeasurementPart {...props} />
      <PlausibilityPart {...props} />
      <FormPart title="Validity">
        <DateTimeInput label="Valid from (optional)" value={form.effectiveFrom} timeZone={timezone} onChange={(effectiveFrom) => onChange({ effectiveFrom })} />
      </FormPart>
    </div>
  );
}
