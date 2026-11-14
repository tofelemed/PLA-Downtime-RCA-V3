import type { ShiftInstanceView, ShiftNoteView } from '@/api/v2/types/ops-reports';
import { ReportCard } from '@/features/pla-analytics/components/report-card';
import { cardHelpOf } from '@/features/pla-analytics/reports/report-help';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { formatShortDateTime, useCalendarPreference } from '@/lib/dates';
import { OPS_REPORT_HELP } from '../model/ops-report-help';
import { ShiftNoteForm } from './shift-note-form';

export interface ShiftNotesCardProps {
  localDate: string;
  shiftName: string;
  instances: readonly ShiftInstanceView[];
  notes: readonly ShiftNoteView[];
  timeZone: string;
}

/**
 * Handover notes of the shift (R2): append-only, each with its author, unit and short plant time (page 40 ruling 10).
 * Roles that record events add one in the form; any other reader reads who can, in its place (ruling 19).
 */
export function ShiftNotesCard(props: ShiftNotesCardProps) {
  const { canWriteEvents } = useCapabilities();
  const pref = useCalendarPreference();
  const units = new Map(props.instances.map((i) => [i.unitId, i.unitName]));
  const hasUnits = props.instances.length > 0;
  return (
    <ReportCard title="Handover notes" testId="shift-notes" help={cardHelpOf(OPS_REPORT_HELP.handoverNotes)}>
      {props.notes.length === 0 && <p className="text-sm text-muted-foreground">No notes for this shift yet.</p>}
      <ul className="space-y-2">
        {props.notes.map((note) => (
          <li key={note.id} className="rounded-md border p-2 text-sm" data-testid="shift-note">
            <p className="whitespace-pre-wrap">{note.body}</p>
            <p className="text-xs text-muted-foreground">
              {note.authorName ?? 'Author not recorded'} · {units.get(note.unitId) ?? 'Not recorded'} · {formatShortDateTime(note.createdAt, { timeZone: props.timeZone, ...pref })}
            </p>
          </li>
        ))}
      </ul>
      {canWriteEvents && hasUnits && <ShiftNoteForm localDate={props.localDate} shiftName={props.shiftName} instances={props.instances} />}
      {!canWriteEvents && hasUnits && (
        <p className="text-sm text-muted-foreground" data-testid="shift-note-readers">
          Roles that record events add handover notes.
        </p>
      )}
    </ReportCard>
  );
}
