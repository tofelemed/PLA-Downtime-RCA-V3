import { useState } from 'react';
import { useRecordStopEnginePolicy } from '@/api/v2/queries/reliability-policies';
import type { StopEnginePolicy, StopEngineSettings } from '@/api/v2/types/stop-policy';
import { Button } from '@/features/ux-kit/controls/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/features/ux-kit/controls/input';
import { Label } from '@/components/ui/label';
import { Field } from '@/features/integration-console/components/field';
import { BackdateOverlapList } from '@/features/policy-backdate/backdate-overlap-list';
import { backdateBodyOf, backdateErrors, EMPTY_BACKDATE } from '@/features/policy-backdate/backdate-model';
import { CommissioningBackdateFields } from '@/features/policy-backdate/commissioning-backdate-fields';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { isSeedNote } from '@/features/ux-kit/format/built-in-default';
import { FormPart } from '@/features/ux-kit/form-part';
import { SaveFailureAlert } from '@/features/ux-kit/save-result';
import type { PolicySaveFeedback } from './use-policy-save-feedback';

type SecondsKey = 'debounceSeconds' | 'restartConfirmSeconds' | 'duplicateToleranceSeconds' | 'incidentWindowSeconds';
type FlagKey = 'deriveFromState' | 'autoMergeDuplicates';

const SECONDS_LABELS: Readonly<Record<SecondsKey, string>> = {
  debounceSeconds: 'Stop debounce (seconds)',
  restartConfirmSeconds: 'Restart confirmation (seconds)',
  duplicateToleranceSeconds: 'Duplicate merge tolerance (seconds)',
  incidentWindowSeconds: 'Incident grouping window (seconds)',
};
/** The field's own message (page 51 ruling 15). */
export const SECONDS_ERROR = 'Whole seconds from 0 to 86400';
const CORRECT_FIRST = 'Correct the marked fields first.';

const wholeSeconds = (value: number) => Number.isInteger(value) && value >= 0 && value <= 86400;
const recordLabel = (backdated: boolean) => (backdated ? 'Send backdated stop detection settings for approval' : 'Send stop detection settings for approval');

interface FieldProps {
  values: StopEngineSettings;
  set: (patch: Partial<StopEngineSettings>) => void;
}

function SecondsField({ name, values, set }: FieldProps & { name: SecondsKey }) {
  const id = `stop-engine-${name}`;
  return (
    <Field id={id} label={SECONDS_LABELS[name]} error={wholeSeconds(values[name]) ? null : SECONDS_ERROR}>
      <Input id={id} type="number" min={0} max={86400} step={1} value={Number.isFinite(values[name]) ? values[name] : ''} onChange={(e) => set({ [name]: e.target.value === '' ? Number.NaN : Number(e.target.value) })} />
    </Field>
  );
}

function FlagField({ name, label, values, set }: FieldProps & { name: FlagKey; label: string }) {
  const id = `stop-engine-${name}`;
  return (
    <div className="flex items-center gap-2 sm:col-span-2">
      <Checkbox id={id} checked={values[name]} onCheckedChange={(checked) => set({ [name]: checked === true })} />
      <Label htmlFor={id} className="font-normal">
        {label}
      </Label>
    </div>
  );
}

export interface StopEngineFormProps {
  policy: StopEnginePolicy;
  unitId: string;
  saving: PolicySaveFeedback;
  /** closes the side panel (the draft is dropped) */
  onCancel: () => void;
}

/**
 * A new version of the stop detection settings, starting from the settings in force (page 51 rulings 14, 15, 18): titled
 * parts, 40 px controls, each wrong field marked with its own message, Send disabled with the reason beside it; a second
 * person approves the version before it applies (C02).
 */
export function StopEngineForm({ policy, unitId, saving, onCancel }: StopEngineFormProps) {
  const [values, setValues] = useState<StopEngineSettings>(policy);
  const [notes, setNotes] = useState(isSeedNote(policy.notes) ? '' : policy.notes ?? '');
  const [backdate, setBackdate] = useState(EMPTY_BACKDATE);
  const [checkBackdate, setCheckBackdate] = useState(false);
  const command = useRecordStopEnginePolicy();
  const failure = saving.feedback.failure;
  const set = (patch: Partial<StopEngineSettings>) => setValues((current) => ({ ...current, ...patch }));
  const valid = (Object.keys(SECONDS_LABELS) as SecondsKey[]).every((key) => wholeSeconds(values[key]));
  const save = async () => {
    saving.feedback.clearFailure();
    setCheckBackdate(true);
    if (Object.keys(backdateErrors(backdate)).length > 0) return;
    // Send only the DTO fields, never the version metadata returned by GET.
    const { deriveFromState, debounceSeconds, restartConfirmSeconds, duplicateToleranceSeconds, autoMergeDuplicates, incidentWindowSeconds } = values;
    const body = { ...(unitId ? { unitId } : {}), deriveFromState, debounceSeconds, restartConfirmSeconds, duplicateToleranceSeconds, autoMergeDuplicates, incidentWindowSeconds, notes, ...backdateBodyOf(backdate) };
    // a refusal stays in the red alert above the fields, with the input kept
    await saving.record(() => command.submit(body)).catch(() => null);
  };
  return (
    <div className="space-y-4">
      <SaveFailureAlert error={failure} />
      <BackdateOverlapList error={failure} />
      <fieldset disabled={command.isPending} className="space-y-4">
        <FormPart title="Derived stops">
          <FlagField name="deriveFromState" label="Derive stops from unit state" values={values} set={set} />
          <SecondsField name="debounceSeconds" values={values} set={set} />
          <SecondsField name="restartConfirmSeconds" values={values} set={set} />
        </FormPart>
        <FormPart title="Duplicates and incidents">
          <SecondsField name="duplicateToleranceSeconds" values={values} set={set} />
          <FlagField name="autoMergeDuplicates" label="Automatically merge unique cross-source duplicates" values={values} set={set} />
          <SecondsField name="incidentWindowSeconds" values={values} set={set} />
        </FormPart>
        <FormPart title="Notes">
          <Field id="stop-engine-notes" label="Notes" className="sm:col-span-2">
            <Input id="stop-engine-notes" maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
        </FormPart>
      </fieldset>
      <FormPart title="Commissioning">
        <div className="sm:col-span-2">
          <CommissioningBackdateFields idPrefix="stop-engine" value={backdate} onChange={setBackdate} errors={checkBackdate ? backdateErrors(backdate) : {}} takesEffect="approval" disabled={command.isPending} />
        </div>
      </FormPart>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <DisabledReason id="stop-engine-reason" reason={valid ? null : CORRECT_FIRST} />
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button disabled={!valid || command.isPending} aria-describedby={valid ? undefined : 'stop-engine-reason'} onClick={() => void save()}>
          {recordLabel(backdate.effectiveFrom !== null)}
        </Button>
      </div>
    </div>
  );
}
