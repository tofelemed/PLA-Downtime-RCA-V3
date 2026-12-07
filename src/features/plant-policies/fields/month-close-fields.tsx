import { FormPart } from '@/features/ux-kit/form-part';
import { type FormBinding, NumberField, SwitchField } from './field-controls';

/** Month close: the two working-day deadlines and the two conditions (materiality routing is carried over as it is). */
export function MonthCloseFields({ form }: { form: FormBinding }) {
  return (
    <>
      <FormPart title="Deadlines" hint="Working days after month end, on the plant's month calendar and weekend.">
        <NumberField form={form} name="quantitiesCloseWorkingDay" label="Quantities close" min={1} max={20} step="1" />
        <NumberField form={form} name="financeSignOffWorkingDay" label="Finance sign-off" min={1} max={20} step="1" />
      </FormPart>
      <FormPart title="Before the close">
        <SwitchField form={form} name="blockOnOpenProposals" label="An open change proposal blocks the close" />
        <SwitchField form={form} name="requireCertifiedDays" label="Every production day must be certified" />
      </FormPart>
    </>
  );
}
