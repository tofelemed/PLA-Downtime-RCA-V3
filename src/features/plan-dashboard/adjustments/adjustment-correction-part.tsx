import { DecimalInput } from '@/features/ux-kit/decimal-input';
import { FormField } from '@/features/ux-kit/form-field';
import { FormPart } from '@/features/ux-kit/form-part';
import { ADJUSTMENT_BASIS_LABELS, ADJUSTMENT_KIND_LABELS } from '../model/actuals-labels';
import type { AdjustmentFormValues, ProductOption } from '../model/adjustment-form';
import type { AdjustmentFormState } from './use-adjustment-form';

/** The form's selects at the 40 px height of the inputs beside them (page 11 ruling 6, D2-2). */
const SELECT = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm';

export interface AdjustmentCorrectionPartProps {
  form: AdjustmentFormState;
  options: readonly ProductOption[];
  /** the chosen product's unit, said once in "Change (t)" (X17); null when it has none */
  uom: string | null;
}

function ChoiceOptions({ labels }: { labels: Readonly<Record<string, string>> }) {
  return (
    <>
      {Object.entries(labels).map(([value, label]) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </>
  );
}

/** "Correction": Product · Corrects, then Change (t) · Basis; the example of the change is its placeholder (ruling 7). */
export function AdjustmentCorrectionPart({ form, options, uom }: AdjustmentCorrectionPartProps) {
  const { values, errors, set } = form;
  return (
    <FormPart title="Correction">
      <FormField id="adjSlice" label="Product" required error={errors.sliceId}>
        <select id="adjSlice" className={SELECT} value={values.sliceId} onChange={(e) => set('sliceId', e.target.value)}>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </FormField>
      <FormField id="adjKind" label="Corrects" required>
        <select id="adjKind" className={SELECT} value={values.kind} onChange={(e) => set('kind', e.target.value as AdjustmentFormValues['kind'])}>
          <ChoiceOptions labels={ADJUSTMENT_KIND_LABELS} />
        </select>
      </FormField>
      <FormField id="adjQuantity" label={uom ? `Change (${uom})` : 'Change'} required error={errors.quantity}>
        <DecimalInput id="adjQuantity" value={values.quantity} allowNegative placeholder="e.g. -5" onChange={(v) => set('quantity', v)} onTextChange={form.setQuantityText} />
      </FormField>
      <FormField id="adjBasis" label="Basis" required>
        <select id="adjBasis" className={SELECT} value={values.basis} onChange={(e) => set('basis', e.target.value as AdjustmentFormValues['basis'])}>
          <ChoiceOptions labels={ADJUSTMENT_BASIS_LABELS} />
        </select>
      </FormField>
    </FormPart>
  );
}
