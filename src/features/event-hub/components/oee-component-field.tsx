import { FormField } from '@/features/ux-kit/form-field';
import { FORM_SELECT_CLASS } from '@/features/ux-kit/form-part';
import { labelOf, OEE_COMPONENT_LABELS } from '@/features/ux-kit/labels';
import type { EventFormField, EventFormValues, FieldErrors } from '../model/event-form';
import { OEE_COMPONENTS } from '../model/event-filters';
import { FIELD_WIDTH } from './field-width';

interface OeeComponentForm {
  values: EventFormValues;
  errors: FieldErrors;
  setField: (field: EventFormField, value: string) => void;
}

/**
 * The OEE component the stop counts in (Marun E2E 1.5): stored value shown; "— from the reason code —" is offered on a
 * new event and, on edit, only while the stored value is empty (page 31 rulings 12, 13: a stored value cannot be cleared
 * back to the reason's default); a choice is sent as `oeeComponent` (create / PATCH DTO).
 */
export function OeeComponentField({ form, offerEmpty = true }: { form: OeeComponentForm; offerEmpty?: boolean }) {
  const { values, errors, setField } = form;
  return (
    <FormField id="oeeComponent" label="OEE component" error={errors.oeeComponent} errorTestId="error-oeeComponent" className={FIELD_WIDTH.select}>
      <select id="oeeComponent" className={FORM_SELECT_CLASS} value={values.oeeComponent} onChange={(e) => setField('oeeComponent', e.target.value)}>
        {(offerEmpty || values.oeeComponent === '') && <option value="">— from the reason code —</option>}
        {OEE_COMPONENTS.map((value) => <option key={value} value={value}>{labelOf(OEE_COMPONENT_LABELS, value)}</option>)}
      </select>
    </FormField>
  );
}
