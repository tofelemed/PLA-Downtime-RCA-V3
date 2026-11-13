import { DateTimeInput } from '@/features/ux-kit/date-inputs';
import { FormPart } from '@/features/ux-kit/form-part';
import type { AdjustmentFormState } from './use-adjustment-form';

export interface AdjustmentWindowPartProps {
  form: AdjustmentFormState;
  timezone: string;
  /** "Within 29 Oct 00:00 – 30 Oct 00:00": the chosen product's time in the period (ruling 9) */
  hint?: string;
}

/** "Measurement window (optional)": both ends or neither, on the plant clock; "optional" said once, in the title. */
export function AdjustmentWindowPart({ form, timezone, hint }: AdjustmentWindowPartProps) {
  const { values, errors, set } = form;
  return (
    <FormPart title="Measurement window (optional)" hint={hint}>
      <DateTimeInput label="Measured from" value={values.windowFrom} timeZone={timezone} onChange={(v) => set('windowFrom', v)} />
      <DateTimeInput label="Measured to" value={values.windowTo} timeZone={timezone} error={errors.windowTo ?? null} onChange={(v) => set('windowTo', v)} />
    </FormPart>
  );
}
