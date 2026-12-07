import { roleLabel } from '@/features/ux-kit/labels';
import { FormPart } from '@/features/ux-kit/form-part';
import { ChoiceField, type FormBinding, NumberField } from './field-controls';

const ROLES = ['production_accountant', 'manager_approver', 'finance_approver'];

/** The roles offered, with the one stored kept when it is another. */
const roleOptions = (stored: string | boolean | undefined) =>
  [...new Set([...ROLES, ...(typeof stored === 'string' && stored ? [stored] : [])])].map((role) => ({ value: role, label: roleLabel(role) }));

/** Reconciliation deadlines: hours after the production day ends, and the repeated-rejection escalation. */
export function SlaFields({ form }: { form: FormBinding }) {
  return (
    <>
      <FormPart title="Due within (hours)" hint="Hours after the production day ends; a resubmission counts from the rejection. The escalation levels are carried over.">
        <NumberField form={form} name="submitWithinHours" label="Submission (h)" min={0} />
        <NumberField form={form} name="approveWithinHours" label="Approval (h)" min={0} />
        <NumberField form={form} name="resubmitWithinHours" label="Resubmission (h)" min={0} />
      </FormPart>
      <FormPart title="Repeated rejection">
        <NumberField form={form} name="rejectionEscalationCount" label="Escalate at rejection number" min={1} step="1" />
        <ChoiceField form={form} name="rejectionEscalationRole" label="Role told" options={roleOptions(form.fields.rejectionEscalationRole)} />
      </FormPart>
    </>
  );
}
