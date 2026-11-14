import { useId } from 'react';
import { ATTRIBUTE_DATA_TYPES, ATTRIBUTE_ENTITY_TYPES, type AttributeDataType, type AttributeEntityType } from '@/api/v2/types/administration';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { FormPart } from '@/features/ux-kit/form-part';
import { ATTRIBUTE_DATA_TYPE_LABELS, ATTRIBUTE_ENTITY_LABELS } from '@/features/ux-kit/labels';
import { FormField } from '../shared/form-field';
import type { AttributeFormErrors, AttributeFormValues } from './attribute-form-model';

export interface AttributeFieldsProps {
  values: AttributeFormValues;
  errors: AttributeFormErrors;
  mode: 'create' | 'edit';
  set: (patch: Partial<AttributeFormValues>) => void;
}

/** Types with rules of their own (text length / pattern, number limits, choices). */
const RULED_TYPES: ReadonlySet<string> = new Set(['string', 'number', 'select']);

/** Chosen once, on a new attribute: the level and the internal name (on edit the band names them, ruling 14). */
function CreateOnlyFields({ values, errors, set }: AttributeFieldsProps) {
  const ids = { level: useId(), name: useId() };
  return (
    <>
      <FormField htmlFor={ids.level} label="Hierarchy level">
        <Select value={values.entityType} onValueChange={(entityType) => set({ entityType: entityType as AttributeEntityType })}>
          <SelectTrigger id={ids.level} className="h-10"><SelectValue /></SelectTrigger>
          <SelectContent>{ATTRIBUTE_ENTITY_TYPES.map((type) => <SelectItem key={type} value={type}>{ATTRIBUTE_ENTITY_LABELS[type]}</SelectItem>)}</SelectContent>
        </Select>
      </FormField>
      <FormField htmlFor={ids.name} label="Internal name" hint="Lowercase, no spaces, e.g. location_code. Cannot change later." error={errors.name} required>
        <Input id={ids.name} className="h-10" value={values.name} onChange={(e) => set({ name: e.target.value })} />
      </FormField>
    </>
  );
}

/** Field: (on create) level and internal name; type of value, display name, help text. */
function FieldPart(props: AttributeFieldsProps) {
  const { values, errors, mode, set } = props;
  const ids = { type: useId(), display: useId(), description: useId() };
  return (
    <FormPart title="Field">
      {mode === 'create' && <CreateOnlyFields {...props} />}
      <FormField htmlFor={ids.type} label="Type of value">
        <Select value={values.dataType} onValueChange={(dataType) => set({ dataType: dataType as AttributeDataType })}>
          <SelectTrigger id={ids.type} className="h-10"><SelectValue /></SelectTrigger>
          <SelectContent>{ATTRIBUTE_DATA_TYPES.map((type) => <SelectItem key={type} value={type}>{ATTRIBUTE_DATA_TYPE_LABELS[type]}</SelectItem>)}</SelectContent>
        </Select>
      </FormField>
      <FormField htmlFor={ids.display} label="Display name" error={errors.displayName} required>
        <Input id={ids.display} className="h-10" value={values.displayName} onChange={(e) => set({ displayName: e.target.value })} />
      </FormField>
      <div className="sm:col-span-2">
        <FormField htmlFor={ids.description} label="Help text">
          <Textarea id={ids.description} rows={2} value={values.description} onChange={(e) => set({ description: e.target.value })} />
        </FormField>
      </div>
    </FormPart>
  );
}

/** Value: default value, position, required, in use. */
function ValuePart({ values, errors, set }: AttributeFieldsProps) {
  const ids = { fallback: useId(), order: useId(), required: useId(), active: useId() };
  return (
    <FormPart title="Value">
      <FormField htmlFor={ids.fallback} label="Default value">
        <Input id={ids.fallback} className="h-10" value={values.defaultValue} onChange={(e) => set({ defaultValue: e.target.value })} />
      </FormField>
      <FormField htmlFor={ids.order} label="Position" hint="Lower numbers come first; empty = last." error={errors.displayOrder}>
        <Input id={ids.order} className="h-10" inputMode="numeric" value={values.displayOrder} onChange={(e) => set({ displayOrder: e.target.value })} />
      </FormField>
      <div className="flex min-h-10 items-center gap-2">
        <Switch id={ids.required} checked={values.isRequired} onCheckedChange={(isRequired) => set({ isRequired })} />
        <Label htmlFor={ids.required}>Required</Label>
      </div>
      <div className="flex min-h-10 items-center gap-2">
        <Switch id={ids.active} checked={values.isActive} onCheckedChange={(isActive) => set({ isActive })} />
        <Label htmlFor={ids.active}>In use (shown in forms)</Label>
      </div>
    </FormPart>
  );
}

/** Length and pattern rules of text, limits of numbers, choices of a choice list. */
function RuleFields({ values, errors, set }: AttributeFieldsProps) {
  const ids = { minLength: useId(), maxLength: useId(), pattern: useId(), minValue: useId(), maxValue: useId(), options: useId() };
  const numberField = (key: 'minLength' | 'maxLength' | 'minValue' | 'maxValue', id: string, label: string) => (
    <FormField htmlFor={id} label={label} error={errors[key]}>
      <Input id={id} className="h-10" inputMode="decimal" value={values[key]} onChange={(e) => set({ [key]: e.target.value })} />
    </FormField>
  );
  if (values.dataType === 'number') return <>{numberField('minValue', ids.minValue, 'Smallest value')}{numberField('maxValue', ids.maxValue, 'Largest value')}</>;
  if (values.dataType === 'select') {
    return (
      <div className="sm:col-span-2">
        <FormField htmlFor={ids.options} label="Choices" hint="One choice per line." error={errors.options} required>
          <Textarea id={ids.options} rows={5} value={values.options} onChange={(e) => set({ options: e.target.value })} />
        </FormField>
      </div>
    );
  }
  return (
    <>
      {numberField('minLength', ids.minLength, 'Shortest length')}
      {numberField('maxLength', ids.maxLength, 'Longest length')}
      <div className="sm:col-span-2">
        <FormField htmlFor={ids.pattern} label="Pattern" hint="Optional regular expression.">
          <Input id={ids.pattern} className="h-10" value={values.pattern} onChange={(e) => set({ pattern: e.target.value })} />
        </FormField>
      </div>
    </>
  );
}

/** The attribute form's titled parts (page 62 ruling 14): Field · Value · Rules (types with rules only), at 40 px. */
export function AttributeFormParts(props: AttributeFieldsProps) {
  return (
    <div className="max-w-3xl space-y-4">
      <FieldPart {...props} />
      <ValuePart {...props} />
      {RULED_TYPES.has(props.values.dataType) && (
        <FormPart title="Rules">
          <RuleFields {...props} />
        </FormPart>
      )}
    </div>
  );
}
