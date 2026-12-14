import { Input } from '@/features/ux-kit/controls/input';
import { Switch } from '@/components/ui/switch';
import { Field } from '@/features/integration-console/components/field';
import { NativeSelect } from '@/features/integration-console/components/native-select';
import type { FieldValues, FormErrors } from '../model/policy-form';

/** The draft's fields, their problems and the setter, as each kind's field block receives them. */
export interface FormBinding {
  fields: FieldValues;
  errors: FormErrors;
  set: (name: string, value: string | boolean) => void;
}

interface ControlProps {
  form: FormBinding;
  name: string;
  label: string;
  /** shown on hover of the label (owner 14 Dec 2026: no hint text under fields) */
  hint?: string;
}

const idOf = (name: string) => `policy-${name}`;
/** The label, its hint on hover. */
const labelOf = (label: string, hint: string | undefined) => (hint ? <span title={hint}>{label}</span> : label);

/** A number typed as text (Latin digits on the wire); blank where the field allows "none". */
export function NumberField({ form, name, label, hint, min, max, step = 'any' }: ControlProps & { min?: number; max?: number; step?: string }) {
  const value = form.fields[name];
  return (
    <Field id={idOf(name)} label={labelOf(label, hint)} error={form.errors[name]}>
      <Input
        id={idOf(name)}
        className="w-32"
        type="number"
        inputMode="decimal"
        min={min}
        max={max}
        step={step}
        value={typeof value === 'string' ? value : ''}
        onChange={(event) => form.set(name, event.target.value)}
        data-testid={idOf(name)}
      />
    </Field>
  );
}

/** A choice among fixed options. */
export function ChoiceField({ form, name, label, hint, options }: ControlProps & { options: ReadonlyArray<{ value: string; label: string }> }) {
  const value = form.fields[name];
  return (
    <Field id={idOf(name)} label={labelOf(label, hint)} error={form.errors[name]}>
      <NativeSelect id={idOf(name)} testId={idOf(name)} size="form" value={typeof value === 'string' ? value : ''} onChange={(next) => form.set(name, next)} options={options} />
    </Field>
  );
}

/** An on / off option, its label beside the switch (40 px row). */
export function SwitchField({ form, name, label }: ControlProps) {
  return (
    <label className="flex min-h-10 items-center gap-2 text-sm">
      <Switch checked={form.fields[name] === true} onCheckedChange={(on) => form.set(name, on)} data-testid={idOf(name)} />
      {label}
    </label>
  );
}
