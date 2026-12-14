import { useId, useState } from 'react';
import { toast } from '@/hooks/use-toast';
import { PlantCalendarFields } from '@/features/admin/plants/plant-calendar-fields';
import { Button } from '@/features/ux-kit/controls/button';
import { DialogShell } from '@/features/ux-kit/controls/dialog-shell';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import type { CalendarPreference } from '@/lib/dates';
import { StatusIcon } from '@/lib/icons';
import { previewOf } from './display-preview';
import { DISPLAY_INFO } from './settings-help';
import { useSaveDisplaySettings } from './use-tenant-display-settings';
import { NO_CHANGE_REASON } from './week-start-choices';

export interface DisplaySettingsDialogProps {
  saved: CalendarPreference;
  timeZone: string;
  onClose: () => void;
}

/** The calendar and digits fields with the live preview under them. */
function DisplayFields({ draft, setDraft, timeZone, busy }: { draft: CalendarPreference; setDraft: (next: CalendarPreference) => void; timeZone: string; busy: boolean }) {
  return (
    <div className="flex flex-col gap-4">
      <PlantCalendarFields
        calendarSystem={draft.calendar}
        digits={draft.digits}
        hover={DISPLAY_INFO}
        disabled={busy}
        set={(patch) => setDraft({ calendar: patch.calendarSystem ?? draft.calendar, digits: patch.digits ?? draft.digits })}
      />
      <p className="text-sm">
        <span className="text-muted-foreground">Preview </span>
        <span data-testid="calendar-preview-draft">{previewOf(timeZone, draft)}</span>
      </p>
    </div>
  );
}

/**
 * Edit the plant's calendar and digits (`PATCH /v2/tenants/:id/display-settings`, the same call as before): the two
 * fields of the New plant form, the live preview, and Save closed until something changes (owner 14 Dec 2026).
 */
export function DisplaySettingsDialog({ saved, timeZone, onClose }: DisplaySettingsDialogProps) {
  const [draft, setDraft] = useState<CalendarPreference>(saved);
  const save = useSaveDisplaySettings();
  const reasonId = useId();
  const dirty = draft.calendar !== saved.calendar || draft.digits !== saved.digits;
  const busy = save.isPending;
  const submit = () =>
    save.mutate(draft, {
      onSuccess: () => {
        toast({ title: 'Plant settings saved', description: 'Dates now show in the chosen calendar.' });
        onClose();
      },
    });
  const footer = (
    <>
      <Button type="button" variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
      <Button type="button" onClick={submit} disabled={!dirty || busy} aria-describedby={dirty ? undefined : reasonId} aria-busy={busy || undefined}>
        {busy && <StatusIcon.loading aria-hidden="true" className="animate-spin" />}
        {busy ? 'Saving…' : 'Save'}
      </Button>
      <DisabledReason id={reasonId} reason={dirty ? null : NO_CHANGE_REASON} />
    </>
  );
  return (
    <DialogShell open onOpenChange={(open) => !open && !busy && onClose()} title="Date and number display" footer={footer} testId="display-settings-dialog">
      <div className="flex flex-col gap-4">
        <DisplayFields draft={draft} setDraft={setDraft} timeZone={timeZone} busy={busy} />
        {save.isError && <FriendlyErrorAlert error={save.error} />}
      </div>
    </DialogShell>
  );
}
