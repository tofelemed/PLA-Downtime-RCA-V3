import { DecimalInput } from '@/features/ux-kit/decimal-input';
import { FormField } from '@/features/ux-kit/form-field';
import { FORM_SELECT_CLASS } from '@/features/ux-kit/form-part';
import { FIELD_WIDTH } from '@/features/event-hub/components/field-width';
import { StepSection } from '@/features/event-hub/components/step-section';
import { ADJUSTMENT_BASIS_LABELS, ADJUSTMENT_KIND_LABELS } from '../model/actuals-labels';
import type { AdjustmentFormValues, ProductOption } from '../model/adjustment-form';
import type { AdjustmentFormState } from './use-adjustment-form';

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

/** Step 1 "Correction": Product · Corrects · Change (t) · Basis, each as wide as its content; the change's example is its placeholder. */
export function AdjustmentCorrectionPart({ form, options, uom }: AdjustmentCorrectionPartProps) {
  const { values, errors, set } = form;
  return (
    <StepSection title="Correction" testId="adjustment-part-correction">
      <FormField id="adjSlice" label="Product" required error={errors.sliceId} className={FIELD_WIDTH.wide}>
        <select id="adjSlice" className={FORM_SELECT_CLASS} value={values.sliceId} onChange={(e) => set('sliceId', e.target.value)}>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </FormField>
      <FormField id="adjKind" label="Corrects" required className={FIELD_WIDTH.select}>
        <select id="adjKind" className={FORM_SELECT_CLASS} value={values.kind} onChange={(e) => set('kind', e.target.value as AdjustmentFormValues['kind'])}>
          <ChoiceOptions labels={ADJUSTMENT_KIND_LABELS} />
        </select>
      </FormField>
      <FormField id="adjQuantity" label={uom ? `Change (${uom})` : 'Change'} required error={errors.quantity} className={FIELD_WIDTH.short}>
        <DecimalInput id="adjQuantity" value={values.quantity} allowNegative placeholder="e.g. -5" onChange={(v) => set('quantity', v)} onTextChange={form.setQuantityText} />
      </FormField>
      <FormField id="adjBasis" label="Basis" required className={FIELD_WIDTH.short}>
        <select id="adjBasis" className={FORM_SELECT_CLASS} value={values.basis} onChange={(e) => set('basis', e.target.value as AdjustmentFormValues['basis'])}>
          <ChoiceOptions labels={ADJUSTMENT_BASIS_LABELS} />
        </select>
      </FormField>
    </StepSection>
  );
}
