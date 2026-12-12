import { Link } from 'react-router-dom';
import { Button } from '@/features/ux-kit/controls/button';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';

export interface FormActionsProps {
  isNew: boolean;
  saving: boolean;
  cancelTo: string;
  /** an existing record has unsaved edits; without them "Save changes" is disabled (QA L4). Default true. */
  dirty?: boolean;
  /** opt-in: "Creating…" / "Saving…" on the primary while the request runs (page 46 ruling 12) */
  busyWords?: boolean;
}

const REASON_ID = 'form-actions-reason';

/** Create / Save changes and Cancel (back to the list) at the end of a master-data form. */
function primaryLabel(isNew: boolean, busy: boolean): string {
  if (busy) return isNew ? 'Creating…' : 'Saving…';
  return isNew ? 'Create' : 'Save changes';
}

export function FormActions({ isNew, saving, cancelTo, dirty = true, busyWords = false }: FormActionsProps) {
  const unchanged = !isNew && !dirty;
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={saving || unchanged} aria-describedby={unchanged ? REASON_ID : undefined}>
          {primaryLabel(isNew, busyWords && saving)}
        </Button>
        <Button type="button" variant="outline" asChild>
          <Link to={cancelTo}>Cancel</Link>
        </Button>
      </div>
      <DisabledReason id={REASON_ID} reason={unchanged && !saving ? 'No changes to save.' : null} />
    </div>
  );
}
