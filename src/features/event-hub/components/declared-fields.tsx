import { FormField } from '@/features/ux-kit/form-field';
import { FORM_SELECT_CLASS } from '@/features/ux-kit/form-part';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { DecimalInput } from '@/features/ux-kit/decimal-input';
import { DECLARED_STATUSES, declaredIdentityHint, type DeclaredField } from '../model/declared-form';
import type { EventFormValues, FieldErrors } from '../model/event-form';
import { FIELD_WIDTH } from './field-width';
import { StepSection } from './step-section';

interface DeclaredForm {
  values: EventFormValues;
  errors: FieldErrors;
  setField: (field: DeclaredField, value: string) => void;
}

function TonnesField({ form, field, label, required = false }: { form: DeclaredForm; field: DeclaredField; label: string; required?: boolean }) {
  return (
    <FormField id={field} label={label} required={required} error={form.errors[field]} errorTestId={`error-${field}`} className={FIELD_WIDTH.short}>
      <DecimalInput id={field} value={form.values[field] || null} onChange={(value) => form.setField(field, value ?? '')} allowNegative />
    </FormField>
  );
}

/**
 * Declared mode, manual "Production loss" (D7): the day's planned and actual output and the shortfall in
 * tonnes, and the OT status. The identity planned − actual = shortfall is only flagged here, as the "!" after the
 * label; the server flags a mismatch for review. The end time is required (see the interval fields).
 */
export function DeclaredFields({ form }: { form: DeclaredForm }) {
  const hint = declaredIdentityHint(form.values);
  return (
    <StepSection title="Production loss (tonnes)" glyph={hint ? <WarnGlyph text={hint} testId="declared-identity-hint" /> : undefined} testId="declared-fields">
      <TonnesField form={form} field="declaredPlanned" label="Planned (t)" />
      <TonnesField form={form} field="declaredActual" label="Actual (t)" />
      <TonnesField form={form} field="declaredShortfall" label="Shortfall (t)" required />
      <FormField id="declaredStatus" label="OT status" className={FIELD_WIDTH.select}>
        <select id="declaredStatus" className={FORM_SELECT_CLASS} value={form.values.declaredStatus} onChange={(e) => form.setField('declaredStatus', e.target.value)}>
          <option value="">— not stated —</option>
          {DECLARED_STATUSES.map((status) => <option key={status} value={status}>{status === 'DETECTED' ? 'Detected' : 'Confirmed'}</option>)}
        </select>
      </FormField>
    </StepSection>
  );
}
