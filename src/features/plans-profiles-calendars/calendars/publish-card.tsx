import { useId, useState } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import type { CalendarPublishView, CalendarVersionView } from '@/api/v2/types/calendars';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useCurrentUserId } from '@/features/auth/use-current-user-id';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { Section } from '@/features/ux-kit/page-layout';
import { useCalendarPreference } from '@/lib/dates';
import { formatShortDate } from '@/lib/dates/short-date';
import type { CalendarEditorState } from '../hooks/use-calendar-editor';
import { publishHelp } from '../model/calendar-help';
import { publishBlockedReason } from '../model/calendar-publish';

export interface PublishCardProps {
  editor: CalendarEditorState;
  /** the stored draft */
  version: CalendarVersionView;
  /** "the site calendar" or "HDPE Extruder 1": whose calendar the version becomes */
  calendarName: string;
  onPublished: (result: CalendarPublishView) => void;
}

/**
 * The Publish card of a stored draft (page 52 ruling 21, Ask 52.3): "Draft: not published yet.", "Publish…" with its
 * reason beside it when disabled, and a confirmation saying what publishing does; the result dialog follows.
 */
export function PublishCard({ editor, version, calendarName, onPublished }: PublishCardProps) {
  const { isSuperAdmin } = useCapabilities();
  const userId = useCurrentUserId();
  const pref = useCalendarPreference();
  const reasonId = useId();
  const [open, setOpen] = useState(false);
  const isDrafter = Boolean(version.createdBy && userId && version.createdBy === userId);
  const reason = publishBlockedReason({ dirty: editor.dirty, isDrafter, isSuperAdmin });
  // the confirmation closes before the request, so the result dialog never opens over it (skill §13 rule 26); a
  // refusal is the red alert at the top of the page, the draft kept
  const publish = () => {
    setOpen(false);
    void editor.publishStored().then((result) => {
      if (result) onPublished(result);
    });
  };
  const n = version.version;
  const from = formatShortDate(version.effectiveFrom, pref, false);
  return (
    <Section framed title="Publish" help={publishHelp()}>
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">Draft: not published yet.</p>
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => setOpen(true)} disabled={Boolean(reason) || editor.publishing} aria-describedby={reason ? reasonId : undefined} data-testid="calendar-publish">
            Publish…
          </Button>
          <DisabledReason id={reasonId} reason={reason} />
        </div>
      </div>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={`Publish calendar version ${n}?`}
        description={`Version ${n} becomes the calendar of ${calendarName} from ${from}. Shifts are generated up to 90 days ahead; past days keep their shifts. A published version never changes.`}
        confirmLabel="Publish version"
        onConfirm={publish}
      />
    </Section>
  );
}
