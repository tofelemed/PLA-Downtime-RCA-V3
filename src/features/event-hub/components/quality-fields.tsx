import type { ReactNode } from 'react';
import { Input } from '@/features/ux-kit/controls/input';
import { FormField } from '@/features/ux-kit/form-field';
import { FORM_SELECT_CLASS, FormPart } from '@/features/ux-kit/form-part';
import { DISPOSITION_CLASS_LABELS, EVENT_DISPOSITION_CLASSES } from '@/features/ux-kit/disposition-labels';
import { DecimalInput } from '@/features/ux-kit/decimal-input';
import type { EventFormField, EventFormValues, FieldErrors } from '../model/event-form';

interface QualityForm {
  values: EventFormValues;
  errors: FieldErrors;
  setField: (field: EventFormField, value: string) => void;
}

const TITLES: Readonly<Record<string, string>> = { quality_loss: 'Off-spec product', production_output: 'Production output', slowdown: 'Slowdown loss' };

/**
 * SME E3: how much product a quality loss affected and what happened to it — sold as a downgrade at a
 * discount, scrapped, or sent to rework. A later recovery of reworked material is recorded on the lot
 * disposition, never by raising good output here. Output and measured slowdown share the quantity controls.
 */
export function QualityFields({ form, wrap = (children) => children }: { form: QualityForm; wrap?: (children: ReactNode) => ReactNode }) {
  const { values, errors, setField } = form;
  const title = TITLES[values.physicalType];
  if (!title) return null;
  const hint = values.physicalType === 'slowdown' ? 'Enter either measured lost quantity with its unit or Output lost (%). It is attributed within the computed performance loss.' : undefined;
  return (
    <FormPart title={title} hint={hint} testId="quality-fields">
      {wrap(
        <>
          <FormField id="quantity" label={values.physicalType === 'slowdown' ? 'Lost quantity (optional when output loss % is given)' : 'Quantity'} error={errors.quantity}>
            <DecimalInput id="quantity" value={values.quantity} onChange={(v) => setField('quantity', v ?? '')} />
          </FormField>
          <FormField id="quantityUom" label="Quantity unit" error={errors.quantityUom}>
            <Input id="quantityUom" value={values.quantityUom} maxLength={32} placeholder="t" onChange={(e) => setField('quantityUom', e.target.value)} />
          </FormField>
        </>,
      )}
      {values.physicalType === 'quality_loss' && (
        <FormField id="dispositionClass" label="Disposition" error={errors.dispositionClass}>
          <select id="dispositionClass" className={FORM_SELECT_CLASS} value={values.dispositionClass} onChange={(e) => setField('dispositionClass', e.target.value)}>
            <option value="">— not decided yet —</option>
            {EVENT_DISPOSITION_CLASSES.map((value) => (
              <option key={value} value={value}>{DISPOSITION_CLASS_LABELS[value]}</option>
            ))}
          </select>
        </FormField>
      )}
    </FormPart>
  );
}
