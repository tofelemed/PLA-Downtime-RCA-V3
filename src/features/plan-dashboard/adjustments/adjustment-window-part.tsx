import { DateTimeInput } from '@/features/ux-kit/date-inputs';
import { StepSection } from '@/features/event-hub/components/step-section';
import type { AdjustmentFormState } from './use-adjustment-form';

export interface AdjustmentWindowPartProps {
  form: AdjustmentFormState;
  timezone: string;
}

/** Step 3 "Measurement window" (optional, said once beside the title): both ends or neither, from the calendar, on the plant clock. */
export function AdjustmentWindowPart({ form, timezone }: AdjustmentWindowPartProps) {
  const { values, errors, set } = form;
  return (
    <StepSection title="Measurement window" aside="optional" testId="adjustment-part-window">
      <DateTimeInput label="Measured from" value={values.windowFrom} timeZone={timezone} compact onChange={(v) => set('windowFrom', v)} />
      <DateTimeInput label="Measured to" value={values.windowTo} timeZone={timezone} compact error={errors.windowTo ?? null} onChange={(v) => set('windowTo', v)} />
    </StepSection>
  );
}
