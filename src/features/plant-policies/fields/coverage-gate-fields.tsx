import { FormPart } from '@/features/ux-kit/form-part';
import { type FormBinding, NumberField, SwitchField } from './field-controls';

/** Coverage gate: the required share of accepted measurement and its estimate rules. */
export function CoverageGateFields({ form }: { form: FormBinding }) {
  return (
    <FormPart title="Measurement coverage">
      <NumberField form={form} name="requiredCoveragePercent" label="Required coverage (%)" min={0} max={100} />
      <SwitchField form={form} name="allowProportionalEstimate" label="Estimate the uncovered part proportionally" />
      <SwitchField form={form} name="countApprovedSubstitutionsAsAccepted" label="Approved substitutions count as accepted measurement" />
    </FormPart>
  );
}
