import { useMemo, useState, type FormEvent } from 'react';
import { Input } from '@/features/ux-kit/controls/input';
import { useChangeRotation } from '@/api/v2/queries/calendars';
import type { CrewRotationView } from '@/api/v2/types/calendars';
import { DateInput } from '@/features/ux-kit/date-inputs';
import { useSaveFeedback } from '@/features/ux-kit/save-result';
import { plantToday } from '@/lib/dates/zoned-time';
import { FormButtons } from '../components/form-buttons';
import { FormDialog } from '../components/form-dialog';
import { FormField } from '../components/form-field';
import { SaveRefusalAlert } from '../components/save-refusal-alert';
import { rotationChangeBody, rotationEditValuesOf, type RotationEditValues } from '../model/rotation-form';

export interface RotationEditDialogProps {
  rotation: CrewRotationView;
  timezone: string;
  onClose: () => void;
}

const STARTED_INFO = 'This rotation has started: only its end date can change. Leave the end date empty for no end.';
const FUTURE_INFO = 'The rotation has not started yet, so every field can change. Leave the end date empty for no end.';
const CYCLE_HINT = 'Shift names separated by commas; “-” is a day off.';

/**
 * "Change end date" (a started rotation) or "Edit rotation" (one that has not started), 7.2b: which fields are
 * offered comes from the server's `started`, never from a date compared in the browser. Only changed fields
 * are sent; a refusal (an overlap names the crew, date and shift) is the red alert, the input kept.
 */
export function RotationEditDialog({ rotation, timezone, onClose }: RotationEditDialogProps) {
  const [values, setValues] = useState<RotationEditValues>(() => rotationEditValuesOf(rotation));
  const change = useChangeRotation();
  const feedback = useSaveFeedback();
  const busy = change.isPending;
  const picker = useMemo(() => ({ fallbackDate: plantToday(timezone) }), [timezone]);
  const set = (patch: Partial<RotationEditValues>) => setValues((prev) => ({ ...prev, ...patch }));
  const title = rotation.started ? 'Change end date' : 'Edit rotation';
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const body = rotationChangeBody(rotation, values);
    if (Object.keys(body).length === 0) return onClose();
    const saved = await feedback.run(() => change.submit({ rotation, body }), 'Rotation changed').catch(() => null);
    if (saved) onClose();
  };
  return (
    <FormDialog open onOpenChange={(open) => !open && !busy && onClose()} title={title} info={rotation.started ? STARTED_INFO : FUTURE_INFO} testId="rotation-edit-dialog">
      <form noValidate className="space-y-3" data-testid="rotation-edit-form" onSubmit={(e) => void submit(e)}>
        <SaveRefusalAlert error={feedback.failure} timezone={timezone} />
        {!rotation.started && (
          <>
            <FormField id="rotationEditCycle" label="Shift cycle" required hint={CYCLE_HINT}>
              <Input id="rotationEditCycle" value={values.cycle} onChange={(e) => set({ cycle: e.target.value })} />
            </FormField>
            <div className="grid gap-3 sm:grid-cols-2">
              <DateInput id="rotationEditAnchor" label="Cycle day 1" required textEntry calendarPicker={picker} value={values.anchorDate} onChange={(anchorDate) => set({ anchorDate })} />
              <DateInput id="rotationEditFrom" label="Effective from" required textEntry calendarPicker={picker} value={values.effectiveFrom} onChange={(effectiveFrom) => set({ effectiveFrom })} />
            </div>
          </>
        )}
        <DateInput id="rotationEditTo" label="Ends before" textEntry calendarPicker={picker} value={values.effectiveTo} onChange={(effectiveTo) => set({ effectiveTo })} />
        <FormButtons label={title} busy={busy} onCancel={onClose} />
      </form>
    </FormDialog>
  );
}
