import { Button } from '@/features/ux-kit/controls/button';
import { DecimalInput } from '@/features/ux-kit/decimal-input';
import { FormPart } from '@/features/ux-kit/form-part';
import { FormField } from '../components/form-field';
import { NativeSelect } from '../components/native-select';
import { PlantDateTimeField } from '../components/plant-date-time-field';
import type { PlanFormValues } from '../model/plan-form';
import type { FieldErrors } from '../model/profile-form';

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
 * Shift target · "Remove target" — and "Add shift target"; the rest of the rules is in the card's help. Ids stay.
 */
export function ManualTargetsEditor({ rows, slices, timezone, errors, productName, onChange }: ManualTargetsEditorProps) {
  const update = (index: number, patch: Partial<Rows[number]>) => onChange(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  const products = slices.map((slice, i) => ({ value: String(i), label: slice.productId ? `Product ${i + 1} · ${productName(slice.productId)}` : `Product ${i + 1}` }));
  return (
    <FormPart title="Manual shift targets" hint="Exact shift starts on the published calendar; shifts not listed get zero.">
      {errors.manualTargets && <p className="text-sm text-destructive sm:col-span-2">{errors.manualTargets}</p>}
      {rows.map((row, index) => (
        <div key={index} className="grid items-end gap-3 border-t pt-3 first:border-t-0 sm:col-span-2 sm:grid-cols-4">
          <FormField id={`manual-slice-${index}`} label="Product" error={errors[`manualTargets.${index}.slicePosition`]}>
            <NativeSelect id={`manual-slice-${index}`} size="form" value={String(row.slicePosition)} options={products} onChange={(value) => update(index, { slicePosition: Number(value) })} />
          </FormField>
          <PlantDateTimeField id={`manual-start-${index}`} label="Shift start" timezone={timezone} value={row.startLocal} error={errors[`manualTargets.${index}.utcStart`]} onChange={(startLocal) => update(index, { startLocal })} />
          <FormField id={`manual-quantity-${index}`} label="Shift target" error={errors[`manualTargets.${index}.target`]}>
            <DecimalInput id={`manual-quantity-${index}`} value={row.target} onChange={(target) => update(index, { target })} />
          </FormField>
          <Button type="button" variant="ghost" onClick={() => onChange(rows.filter((_, i) => i !== index))}>
            Remove target
          </Button>
        </div>
      ))}
      <div className="sm:col-span-2">
        <Button type="button" variant="outline" onClick={() => onChange([...rows, { slicePosition: 0, startLocal: '', target: null }])}>
          Add shift target
        </Button>
      </div>
    </FormPart>
  );
}
