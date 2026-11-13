import { FormField } from '@/features/ux-kit/form-field';
import { FORM_SELECT_CLASS, FormPart } from '@/features/ux-kit/form-part';
import { DecimalInput } from '@/features/ux-kit/decimal-input';
import { DECLARED_STATUSES, declaredIdentityHint, type DeclaredField } from '../model/declared-form';
import type { EventFormValues, FieldErrors } from '../model/event-form';

interface DeclaredForm {
  values: EventFormValues;
  errors: FieldErrors;
  setField: (field: DeclaredField, value: string) => void;
}

function TonnesField({ form, field, label, required = false }: { form: DeclaredForm; field: DeclaredField; label: string; required?: boolean }) {
  return (
    <FormField id={field} label={label} required={required} error={form.errors[field]} errorTestId={`error-${field}`}>
      <DecimalInput id={field} value={form.values[field] || null} onChange={(value) => form.setField(field, value ?? '')} allowNegative />
    </FormField>
  );
}

/**
 * Declared mode, manual "Production loss" (D7): the day's planned and actual output and the shortfall in
 * tonnes, and the OT status. The identity planned − actual = shortfall is only hinted here; the server
 * flags a mismatch for review. The end time is required (see the interval fields).
 */
export function DeclaredFields({ form }: { form: DeclaredForm }) {
  const hint = declaredIdentityHint(form.values);
  return (
    <FormPart title="Production loss (tonnes)" testId="declared-fields">
      <TonnesField form={form} field="declaredPlanned" label="Planned (t)" />
      <TonnesField form={form} field="declaredActual" label="Actual (t)" />
      <TonnesField form={form} field="declaredShortfall" label="Shortfall (t)" required />
      <FormField id="declaredStatus" label="OT status">
        <select id="declaredStatus" className={FORM_SELECT_CLASS} value={form.values.declaredStatus} onChange={(e) => form.setField('declaredStatus', e.target.value)}>
          <option value="">— not stated —</option>
          {DECLARED_STATUSES.map((status) => <option key={status} value={status}>{status === 'DETECTED' ? 'Detected' : 'Confirmed'}</option>)}
        </select>
      </FormField>
      {hint && <p className="text-xs text-warning sm:col-span-2" data-testid="declared-identity-hint">{hint}</p>}
    </FormPart>
  );
}
