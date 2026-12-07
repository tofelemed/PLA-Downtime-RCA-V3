import { FormPart } from '@/features/ux-kit/form-part';
import { type FormBinding, NumberField } from './field-controls';

/** Work reminders: when RCA actions and tasks are due soon or escalated, and when uncoded and long stops are reminded. */
export function WorkReminderFields({ form }: { form: FormBinding }) {
  return (
    <>
      <FormPart title="RCA actions and tasks (days)" hint="The owner is told before the due date; the case lead or assigner is told once it stays overdue.">
        <NumberField form={form} name="dueLeadDays" label="Due soon, days before" min={1} step="1" />
        <NumberField form={form} name="overdueEscalateDays" label="Escalate after, days overdue" min={1} step="1" />
      </FormPart>
      <FormPart title="Uncoded stops (hours)" hint="Hours after the stop ended. Operators and production engineers of the unit are told; the escalation comes after the first reminder.">
        <NumberField form={form} name="uncodedAgeHours" label="Remind after (h)" min={1} step="1" />
        <NumberField form={form} name="uncodedEscalateHours" label="Escalate after (h)" min={1} step="1" />
      </FormPart>
      <FormPart title="Long stops (hours)" hint="Hours an open unplanned stop has run. Production engineering and plant management of the unit are told.">
        <NumberField form={form} name="longStopHours" label="Long stop after (h)" min={1} step="1" />
        <NumberField form={form} name="longStopEscalateHours" label="Escalate after (h)" min={1} step="1" />
      </FormPart>
    </>
  );
}
