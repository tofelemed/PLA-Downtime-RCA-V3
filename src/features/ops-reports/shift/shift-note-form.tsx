import { useState, type FormEvent } from 'react';
import { useCreateShiftNote } from '@/api/v2/queries/shift-handover';
import type { ShiftInstanceView } from '@/api/v2/types/ops-reports';
import { Button } from '@/features/ux-kit/controls/button';
import { Textarea } from '@/components/ui/textarea';
import { InlineError } from '@/features/ux-kit/errors/inline-error';
import { FormField } from '@/features/ux-kit/form-field';
import { FORM_SELECT_CLASS, FormPart } from '@/features/ux-kit/form-part';
import { useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';

/** The note's length limit (R2): the server's, kept. */
const MAX = 2000;
const EMPTY_NOTE = 'Write the note for the next shift.';

export interface ShiftNoteFormProps {
  localDate: string;
  shiftName: string;
  instances: readonly ShiftInstanceView[];
}

/** The unit the note is for, when the shift spans several units (40 px, as the note's other controls). */
function UnitField({ instances, value, onChange }: { instances: readonly ShiftInstanceView[]; value: string; onChange: (unitId: string) => void }) {
  return (
    <FormField id="shift-note-unit" label="Unit">
      <select id="shift-note-unit" className={FORM_SELECT_CLASS} value={value} onChange={(event) => onChange(event.target.value)}>
        {instances.map((instance) => (
          <option key={instance.unitId} value={instance.unitId}>
            {instance.unitName ?? 'Not recorded'}
          </option>
        ))}
      </select>
    </FormField>
  );
}

/**
 * The handover note for the next shift (R2; page 40 ruling 19): one titled part with 40 px controls and one primary
 * "Add note". An empty note is not sent: the field shows the danger border and says why. A typed note asks before
 * the reader leaves; once added the field empties. Notes are append-only (no edit, no delete).
 */
export function ShiftNoteForm({ localDate, shiftName, instances }: ShiftNoteFormProps) {
  const create = useCreateShiftNote();
  const [unitId, setUnitId] = useState(instances[0]?.unitId ?? '');
  const [body, setBody] = useState('');
  const [error, setError] = useState<string | null>(null);
  useUnsavedChangesGuard(body.trim().length > 0);
  const chosen = instances.some((i) => i.unitId === unitId) ? unitId : (instances[0]?.unitId ?? '');
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (body.trim().length === 0) {
      setError(EMPTY_NOTE);
      return;
    }
    setError(null);
    create
      .submit({ unitId: chosen, localDate, shiftName, body })
      .then(() => setBody(''))
      .catch(() => undefined);
  };
  return (
    <form className="space-y-3" onSubmit={onSubmit} noValidate data-testid="shift-note-form">
      <FormPart title="Note for the next shift">
        {instances.length > 1 && <UnitField instances={instances} value={chosen} onChange={setUnitId} />}
        <FormField id="shift-note-body" label="Note" error={error} hint="Up to 2,000 characters." className="sm:col-span-2">
          <Textarea id="shift-note-body" maxLength={MAX} value={body} onChange={(event) => setBody(event.target.value)} rows={3} />
        </FormField>
      </FormPart>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={create.isPending}>
          Add note
        </Button>
        {create.isError && <InlineError error={create.error} title="Could not save the note" />}
      </div>
    </form>
  );
}
