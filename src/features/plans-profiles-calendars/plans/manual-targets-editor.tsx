import { Button } from '@/features/ux-kit/controls/button';
import { DecimalInput } from '@/features/ux-kit/decimal-input';
import { FormPart } from '@/features/ux-kit/form-part';
import { FormField } from '../components/form-field';
import { NativeSelect } from '../components/native-select';
import { PlantDateTimeField } from '../components/plant-date-time-field';
import type { PlanFormValues } from '../model/plan-form';
import type { FieldErrors } from '../model/profile-form';
import { FIELD_WIDTH } from './plan-form-layout';
import { FieldRow } from './plan-form-parts';

type Rows = NonNullable<PlanFormValues['manualTargets']>;

export interface ManualTargetsEditorProps {
  rows: Rows;
  slices: PlanFormValues['slices'];
  timezone: string;
  errors: FieldErrors;
  /** a product's name for the option text ("Product 1 · HDPE grade A") */
  productName: (id: string | null | undefined) => string;
  onChange: (rows: Rows) => void;
}

/**
 * The "Manual shift targets" part of a manual-basis plan (page 35 ruling 8): one row per shift — Product · Shift start ·
 * Shift target · "Remove target" — and "Add shift target". Ids stay.
 */
export function ManualTargetsEditor({ rows, slices, timezone, errors, productName, onChange }: ManualTargetsEditorProps) {
  const update = (index: number, patch: Partial<Rows[number]>) => onChange(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  const products = slices.map((slice, i) => ({ value: String(i), label: slice.productId ? `Product ${i + 1} · ${productName(slice.productId)}` : `Product ${i + 1}` }));
  return (
    <FormPart title="Manual shift targets">
      {errors.manualTargets && <p className="text-sm text-destructive sm:col-span-2">{errors.manualTargets}</p>}
      {rows.map((row, index) => (
        <FieldRow key={index} className="items-end border-t border-border-subtle pt-3 first:border-t-0 sm:col-span-2">
          <FormField id={`manual-slice-${index}`} label="Product" error={errors[`manualTargets.${index}.slicePosition`]} className={FIELD_WIDTH.wide}>
            <NativeSelect id={`manual-slice-${index}`} size="form" value={String(row.slicePosition)} options={products} onChange={(value) => update(index, { slicePosition: Number(value) })} />
          </FormField>
          <div className={FIELD_WIDTH.dateTime}>
            <PlantDateTimeField id={`manual-start-${index}`} label="Shift start" timezone={timezone} value={row.startLocal} error={errors[`manualTargets.${index}.utcStart`]} onChange={(startLocal) => update(index, { startLocal })} />
          </div>
          <FormField id={`manual-quantity-${index}`} label="Shift target" error={errors[`manualTargets.${index}.target`]} className={FIELD_WIDTH.number}>
            <DecimalInput id={`manual-quantity-${index}`} value={row.target} onChange={(target) => update(index, { target })} />
          </FormField>
          <Button type="button" size="sm" variant="ghost" onClick={() => onChange(rows.filter((_, i) => i !== index))}>
            Remove target
          </Button>
        </FieldRow>
      ))}
      <div className="sm:col-span-2">
        <Button type="button" size="sm" variant="secondary" onClick={() => onChange([...rows, { slicePosition: 0, startLocal: '', target: null }])}>
          Add shift target
        </Button>
      </div>
    </FormPart>
  );
}
