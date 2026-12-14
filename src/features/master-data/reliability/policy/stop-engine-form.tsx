import type { StopEngineSettings } from '@/api/v2/types/stop-policy';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Field } from '@/features/integration-console/components/field';
import { Input } from '@/features/ux-kit/controls/input';
import { SECONDS_ERROR, SECONDS_LABELS, wholeSeconds, type SecondsKey } from './stop-engine-model';

type FlagKey = 'deriveFromState' | 'autoMergeDuplicates';

export interface StopEngineFieldsProps {
  values: StopEngineSettings;
  set: (patch: Partial<StopEngineSettings>) => void;
}

function SecondsField({ name, values, set }: StopEngineFieldsProps & { name: SecondsKey }) {
  const id = `stop-engine-${name}`;
  return (
    <Field id={id} label={SECONDS_LABELS[name]} error={wholeSeconds(values[name]) ? null : SECONDS_ERROR}>
      <Input id={id} className="w-28" type="number" min={0} max={86400} step={1} value={Number.isFinite(values[name]) ? values[name] : ''} onChange={(e) => set({ [name]: e.target.value === '' ? Number.NaN : Number(e.target.value) })} />
    </Field>
  );
}

function FlagField({ name, label, values, set }: StopEngineFieldsProps & { name: FlagKey; label: string }) {
  const id = `stop-engine-${name}`;
  return (
    <div className="flex items-center gap-2">
      <Checkbox id={id} checked={values[name]} onCheckedChange={(checked) => set({ [name]: checked === true })} />
      <Label htmlFor={id} className="font-normal">
        {label}
      </Label>
    </div>
  );
}

/** Step 1: whether stops are derived from the unit state, and how chatter and restarts are judged. */
export function DetectionStep({ values, set }: StopEngineFieldsProps) {
  return (
    <div className="space-y-3">
      <FlagField name="deriveFromState" label="Derive stops from unit state" values={values} set={set} />
      <SecondsField name="debounceSeconds" values={values} set={set} />
      <SecondsField name="restartConfirmSeconds" values={values} set={set} />
    </div>
  );
}

/** Step 2: one stop recorded twice, and repeat stops grouped into one incident. */
export function DuplicatesStep({ values, set }: StopEngineFieldsProps) {
  return (
    <div className="space-y-3">
      <SecondsField name="duplicateToleranceSeconds" values={values} set={set} />
      <FlagField name="autoMergeDuplicates" label="Automatically merge unique cross-source duplicates" values={values} set={set} />
      <SecondsField name="incidentWindowSeconds" values={values} set={set} />
    </div>
  );
}
