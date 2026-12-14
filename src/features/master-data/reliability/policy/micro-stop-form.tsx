import { Field } from '@/features/integration-console/components/field';
import { Input } from '@/features/ux-kit/controls/input';
import { ClassThresholdsEditor } from './class-thresholds-editor';
import type { MicroStopDraft, MicroStopErrors } from './micro-stop-form-model';

/** On hover of the threshold (owner 14 Dec 2026: no hint text under fields). */
const THRESHOLD_HOVER = 'Shorter stops stay in running time and reduce performance.';

export interface ThresholdsStepProps {
  draft: MicroStopDraft;
  set: (change: Partial<MicroStopDraft>) => void;
  errors: MicroStopErrors;
}

/** Step 1: the unit's (or plant's) threshold and the thresholds per asset class. */
export function ThresholdsStep({ draft, set, errors }: ThresholdsStepProps) {
  return (
    <div className="space-y-4">
      <div title={THRESHOLD_HOVER}>
        <Field id="micro-seconds" label="Micro-stop threshold (s)" required error={errors.microStopSeconds}>
          <Input id="micro-seconds" className="w-28" inputMode="numeric" value={draft.microStopSeconds} onChange={(e) => set({ microStopSeconds: e.target.value })} />
        </Field>
      </div>
      <ClassThresholdsEditor rows={draft.classes} onChange={(classes) => set({ classes })} error={errors.classes} />
    </div>
  );
}
