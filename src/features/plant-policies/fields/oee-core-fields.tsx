import { FormPart } from '@/features/ux-kit/form-part';
import { ChoiceField, type FormBinding, SwitchField } from './field-controls';

const DERATE_OPTIONS = [
  { value: 'performance', label: 'Performance' },
  { value: 'availability', label: 'Availability' },
];
const OVERLAP_OPTIONS = [
  { value: 'first_out', label: 'First out takes the time' },
  { value: 'equal_share', label: 'Shared equally' },
];

/** OEE rules, core fields only (micro-stops, stop events and transition allowance keep the Stop policy page). */
export function OeeCoreFields({ form }: { form: FormBinding }) {
  return (
    <FormPart title="OEE rules">
      <SwitchField form={form} name="plannedStopsInsideScheduleReduceAvailability" label="Planned stops inside the schedule reduce availability" />
      <ChoiceField form={form} name="derateComponent" label="Rate derate counts against" options={DERATE_OPTIONS} />
      <ChoiceField form={form} name="overlapAllocation" label="Overlapping stops" options={OVERLAP_OPTIONS} />
    </FormPart>
  );
}
