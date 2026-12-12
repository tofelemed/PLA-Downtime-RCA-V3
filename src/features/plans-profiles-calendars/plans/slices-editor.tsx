import { useId } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { DecimalInput } from '@/features/ux-kit/decimal-input';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { FormPart } from '@/features/ux-kit/form-part';
import { ActionIcon } from '@/lib/icons';
import { FormField } from '../components/form-field';
import { NativeSelect, type Option } from '../components/native-select';
import { PlantDateTimeField } from '../components/plant-date-time-field';
import { emptySlice, type SliceRow } from '../model/plan-form';
import type { FieldErrors } from '../model/profile-form';

export interface SlicesEditorProps {
  rows: SliceRow[];
  productOptions: Option[];
  errors: FieldErrors;
  timezone: string;
  onChange: (rows: SliceRow[]) => void;
}

interface ProductEditorProps extends Omit<SlicesEditorProps, 'rows' | 'onChange'> {
  row: SliceRow;
  index: number;
  canRemove: boolean;
  update: (patch: Partial<SliceRow>) => void;
  remove: () => void;
}

const LAST_PRODUCT_REASON = 'A plan needs at least one product.';

/**
 * "Remove product 1" at the sub-heading's end; with one product left it is disabled and says why (ruling 7). The form's
 * one order (UI review 35.2): the button, then its reason, which wraps under the button on a phone.
 */
function RemoveProduct({ n, canRemove, remove }: { n: number; canRemove: boolean; remove: () => void }) {
  const reasonId = useId();
  return (
    <div className="flex flex-wrap items-center justify-end gap-x-2">
      <Button type="button" size="sm" variant="ghost" disabled={!canRemove} aria-describedby={canRemove ? undefined : reasonId} onClick={remove}>
        <ActionIcon.remove className="h-4 w-4" aria-hidden="true" />
        Remove product {n}
      </Button>
      <DisabledReason id={reasonId} reason={canRemove ? null : LAST_PRODUCT_REASON} />
    </div>
  );
}

/**
 * One product as a `fieldset` named "Product 1": Product · Product target; Campaign start · Campaign end; Weight. The
 * floated legend keeps a right margin, so the remove button and its reason never run into it (UI review 35.2).
 */
function ProductEditor({ row, index, productOptions, errors, timezone, canRemove, update, remove }: ProductEditorProps) {
  const n = index + 1;
  const key = (field: string) => `slices.${index}.${field}`;
  return (
    <fieldset className="min-w-0 border-t pt-3 first:border-t-0 first:pt-0 sm:col-span-2" data-testid="slice-row">
      <legend className="float-left mr-3 text-sm font-medium leading-9">Product {n}</legend>
      <RemoveProduct n={n} canRemove={canRemove} remove={remove} />
      <div className="clear-both grid gap-3 pt-2 sm:grid-cols-2">
        <FormField id={`slice-${index}-product`} label="Product" error={errors[key('productId')]} required>
          <NativeSelect id={`slice-${index}-product`} size="form" value={row.productId} options={productOptions} placeholder="Choose a product" invalid={!!errors[key('productId')]} onChange={(v) => update({ productId: v })} />
        </FormField>
        <FormField id={`slice-${index}-target`} label="Product target" error={errors[key('target')]} hint="Replaces the plan target for this product.">
          <DecimalInput id={`slice-${index}-target`} value={row.target} onChange={(v) => update({ target: v })} />
        </FormField>
        <PlantDateTimeField id={`slice-${index}-from`} label="Campaign start" value={row.campaignFrom} timezone={timezone} error={errors[key('campaignFrom')]} hint="Empty: the whole window." onChange={(v) => update({ campaignFrom: v })} />
        <PlantDateTimeField id={`slice-${index}-to`} label="Campaign end" value={row.campaignTo} timezone={timezone} error={errors[key('campaignTo')]} onChange={(v) => update({ campaignTo: v })} />
        <FormField id={`slice-${index}-weight`} label="Weight" error={errors[key('weight')]} hint="Used only with explicit product weights.">
          <DecimalInput id={`slice-${index}-weight`} value={row.weight} onChange={(v) => update({ weight: v })} />
        </FormField>
      </div>
    </fieldset>
  );
}

/**
 * The "Products" part (page 35 ruling 7; was "Product slices"): sequential campaigns, each under its own sub-heading and
 * separated by a rule, not boxed; "Add product" under the last one. Ids (`slice-<n>-…`) and test ids stay.
 */
export function SlicesEditor({ rows, productOptions, errors, timezone, onChange }: SlicesEditorProps) {
  const update = (index: number, patch: Partial<SliceRow>) => onChange(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  return (
    <FormPart title="Products" testId="slices">
      {errors.slices && <p className="text-xs text-destructive sm:col-span-2">{errors.slices}</p>}
      {rows.map((row, index) => (
        <ProductEditor
          key={index}
          row={row}
          index={index}
          productOptions={productOptions}
          errors={errors}
          timezone={timezone}
          canRemove={rows.length > 1}
          update={(patch) => update(index, patch)}
          remove={() => onChange(rows.filter((_, i) => i !== index))}
        />
      ))}
      <div className="sm:col-span-2">
        <Button type="button" size="sm" variant="outline" onClick={() => onChange([...rows, emptySlice()])}>
          <ActionIcon.add className="h-4 w-4" aria-hidden="true" />
          Add product
        </Button>
      </div>
    </FormPart>
  );
}
