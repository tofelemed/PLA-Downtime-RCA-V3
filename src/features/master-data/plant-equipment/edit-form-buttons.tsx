import { Button } from '@/features/ux-kit/controls/button';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';

export interface EditFormButtonsProps {
  saving: boolean;
  /** the draft has unsaved edits: "Save changes" waits for one */
  dirty: boolean;
  onCancel: () => void;
  /** the reason line's id (one per form on the page) */
  reasonId: string;
}

/** The foot of a record's edit form: Cancel (grey) then Save changes (primary), right-aligned; Save waits for a change, saying why on hover. */
export function EditFormButtons({ saving, dirty, onCancel, reasonId }: EditFormButtonsProps) {
  const unchanged = !dirty && !saving;
  return (
    <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border-subtle pt-4">
      <DisabledReason id={reasonId} reason={unchanged ? 'No changes to save.' : null} />
      <Button type="button" variant="secondary" onClick={onCancel} disabled={saving}>Cancel</Button>
      <Button type="submit" disabled={saving || !dirty} aria-describedby={unchanged ? reasonId : undefined}>
        {saving ? 'Saving…' : 'Save changes'}
      </Button>
    </div>
  );
}
