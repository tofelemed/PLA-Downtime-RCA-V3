import { Input } from '@/features/ux-kit/controls/input';
import { FormField } from '@/features/ux-kit/form-field';
import { FORM_SELECT_CLASS } from '@/features/ux-kit/form-part';
import type { EventFormField, EventFormValues, FieldErrors } from '../model/event-form';
import { FIELD_WIDTH } from './field-width';

const IMPACTS: ReadonlyArray<[string, string]> = [
  ['full_stop', 'Stops the unit'],
  ['fractional', 'Reduces output (unit keeps running)'],
  ['none', 'No production impact (e.g. standby took over)'],
];

/** Page 31 ruling 14: an empty stored impact says so; it counts as stopping the unit, and nothing new is saved while it stays. */
const NOT_STATED = '— not stated (counts as stopping the unit) —';

interface ImpactForm {
  values: EventFormValues;
  errors: FieldErrors;
  setField: (field: EventFormField, value: string) => void;
}

/**
 * SME Q5: what a stop did to production — stopped the unit, reduced output by a share (a rate loss, not
 * stopped time) or nothing (an equipment event without production loss). Downtime only. `basisText`: what
 * decided the stored impact (`impactBasis` in words), on the label's hover (owner 13 Dec 2026: no text under fields).
 * Both fields take their messages through the shared field wiring (page 31 ruling 18).
 */
export function ImpactFields({ form, basisText = null }: { form: ImpactForm; basisText?: string | null }) {
  const { values, errors, setField } = form;
  if (!['downtime', 'slowdown'].includes(values.physicalType)) return null;
  return (
    <>
      {values.physicalType === 'downtime' && (
        <FormField
          id="impactMode"
          label={basisText ? <span title={basisText} data-testid="impact-basis">Impact on production</span> : 'Impact on production'}
          className={FIELD_WIDTH.wide}
        >
          <select id="impactMode" className={FORM_SELECT_CLASS} value={values.impactMode} onChange={(e) => setField('impactMode', e.target.value)}>
            {values.impactMode === '' && <option value="">{NOT_STATED}</option>}
            {IMPACTS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </FormField>
      )}
      {(values.impactMode === 'fractional' || values.physicalType === 'slowdown') && (
        <FormField id="impactPercent" label="Output lost (%)" error={errors.impactPercent} className={FIELD_WIDTH.short}>
          <Input id="impactPercent" inputMode="decimal" value={values.impactPercent} onChange={(e) => setField('impactPercent', e.target.value)} />
        </FormField>
      )}
    </>
  );
}
