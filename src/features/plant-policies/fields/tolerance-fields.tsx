import { FormPart } from '@/features/ux-kit/form-part';
import { ChoiceField, type FormBinding, NumberField, SwitchField } from './field-controls';

const MODE_OPTIONS = [
  { value: 'zero', label: 'Zero' },
  { value: 'percent', label: 'Percent of the plan target' },
  { value: 'absolute', label: 'Quantity' },
];
const GATE_OPTIONS = [
  { value: 'warn', label: 'Warn' },
  { value: 'block', label: 'Block' },
];
const OVER_LIMIT_OPTIONS = [
  { value: 'second_review', label: 'A second reviewer before approval' },
  { value: 'refuse', label: 'Refused at save' },
];
const NONE_HINT = 'Leave blank for none';

/** Tolerance and coding gates: the approval tolerance, unaccounted loss, the two coding gates and the bridge limits. */
export function ToleranceFields({ form }: { form: FormBinding }) {
  const mode = form.fields.mode;
  return (
    <>
      <FormPart title="Approval tolerance">
        <ChoiceField form={form} name="mode" label="Tolerance" options={MODE_OPTIONS} />
        {mode === 'percent' && <NumberField form={form} name="value" label="Tolerance (% of the plan target)" hint="Per cent points: 0.5 = 0.5 %" min={0} />}
        {mode === 'absolute' && <NumberField form={form} name="value" label="Tolerance (slice unit of measure)" min={0} />}
        <SwitchField form={form} name="allowUnaccountedClassification" label="Unexplained loss may be classified as unaccounted" />
        <NumberField form={form} name="unaccountedTargetPercent" label="Unaccounted target (% of the shortfall)" hint={`Reporting only. ${NONE_HINT}`} min={0} max={100} />
      </FormPart>
      <FormPart title="Coding gates" hint="Share of stopped time that must be coded.">
        <ChoiceField form={form} name="submitGateMode" label="Shift submission" options={GATE_OPTIONS} />
        <NumberField form={form} name="submitGatePercent" label="Shift target (%)" min={0} max={100} />
        <ChoiceField form={form} name="dayGateMode" label="Day certification" options={GATE_OPTIONS} />
        <NumberField form={form} name="dayGatePercent" label="Day target (%)" min={0} max={100} />
      </FormPart>
      <FormPart title="Bridge limits">
        <NumberField form={form} name="bridgeAbsolute" label="Quantity limit (slice unit of measure)" hint={NONE_HINT} min={0} />
        <NumberField form={form} name="bridgeRelativePercent" label="Share limit (% of the plan target)" hint={NONE_HINT} min={0} max={100} />
        <ChoiceField form={form} name="bridgeOverLimit" label="Over the limit" options={OVER_LIMIT_OPTIONS} />
      </FormPart>
    </>
  );
}
