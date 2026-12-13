import type { ReactNode } from 'react';
import { Input } from '@/features/ux-kit/controls/input';
import { FormField } from '@/features/ux-kit/form-field';
import { FORM_SELECT_CLASS } from '@/features/ux-kit/form-part';
import { DISPOSITION_CLASS_LABELS, EVENT_DISPOSITION_CLASSES } from '@/features/ux-kit/disposition-labels';
import { DecimalInput } from '@/features/ux-kit/decimal-input';
import type { EventFormField, EventFormValues, FieldErrors } from '../model/event-form';
import { FIELD_WIDTH } from './field-width';
import { StepSection } from './step-section';

interface QualityForm {
  values: EventFormValues;
  errors: FieldErrors;
  setField: (field: EventFormField, value: string) => void;
}

const TITLES: Readonly<Record<string, string>> = { quality_loss: 'Off-spec product', production_output: 'Production output', slowdown: 'Slowdown loss' };

/**
 * SME E3: how much product a quality loss affected and what happened to it — sold as a downgrade at a
 * discount, scrapped, or sent to rework. A later recovery of reworked material is recorded on the lot
 * disposition, never by raising good output here. Output and measured slowdown share the quantity controls; a slowdown
 * takes either its lost quantity or the output lost (%), which the form's checks say.
 */
export function QualityFields({ form, wrap = (children) => children, action }: { form: QualityForm; wrap?: (children: ReactNode) => ReactNode; action?: ReactNode }) {
  const { values, errors, setField } = form;
  const title = TITLES[values.physicalType];
  if (!title) return null;
  return (
    <StepSection title={title} action={action} testId="quality-fields">
      {wrap(
        <>
          <FormField id="quantity" label={values.physicalType === 'slowdown' ? 'Lost quantity' : 'Quantity'} error={errors.quantity} className={FIELD_WIDTH.short}>
            <DecimalInput id="quantity" value={values.quantity} onChange={(v) => setField('quantity', v ?? '')} />
          </FormField>
          <FormField id="quantityUom" label="Quantity unit" error={errors.quantityUom} className={FIELD_WIDTH.short}>
            <Input id="quantityUom" value={values.quantityUom} maxLength={32} placeholder="t" onChange={(e) => setField('quantityUom', e.target.value)} />
          </FormField>
        </>,
      )}
      {values.physicalType === 'quality_loss' && (
        <FormField id="dispositionClass" label="Disposition" error={errors.dispositionClass} className={FIELD_WIDTH.select}>
          <select id="dispositionClass" className={FORM_SELECT_CLASS} value={values.dispositionClass} onChange={(e) => setField('dispositionClass', e.target.value)}>
            <option value="">— not decided yet —</option>
            {EVENT_DISPOSITION_CLASSES.map((value) => (
              <option key={value} value={value}>{DISPOSITION_CLASS_LABELS[value]}</option>
            ))}
          </select>
        </FormField>
      )}
    </StepSection>
  );
}
