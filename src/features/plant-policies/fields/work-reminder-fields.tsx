import { FormPart } from '@/features/ux-kit/form-part';
import { type FormBinding, NumberField } from './field-controls';

/** Work reminders: when RCA actions and tasks are due soon or escalated, and when uncoded and long stops are reminded. */
export function WorkReminderFields({ form }: { form: FormBinding }) {
  return (
    <>
      <FormPart title="RCA actions and tasks (days)">
        <NumberField form={form} name="dueLeadDays" label="Due soon, days before" hint="The owner is told" min={1} step="1" />
        <NumberField form={form} name="overdueEscalateDays" label="Escalate after, days overdue" hint="The case lead or assigner is told" min={1} step="1" />
      </FormPart>
      <FormPart title="Uncoded stops (hours after the stop ended)">
        <NumberField form={form} name="uncodedAgeHours" label="Remind after (h)" hint="Operators and production engineers of the unit are told" min={1} step="1" />
        <NumberField form={form} name="uncodedEscalateHours" label="Escalate after (h)" hint="After the first reminder" min={1} step="1" />
      </FormPart>
      <FormPart title="Long stops (hours an open unplanned stop has run)">
        <NumberField form={form} name="longStopHours" label="Long stop after (h)" hint="Production engineering and plant management of the unit are told" min={1} step="1" />
        <NumberField form={form} name="longStopEscalateHours" label="Escalate after (h)" min={1} step="1" />
      </FormPart>
    </>
  );
}
