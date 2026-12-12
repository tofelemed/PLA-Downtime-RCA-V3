import { useNavigate } from 'react-router-dom';
import type { HandoverEventView } from '@/api/v2/types/ops-reports';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { formatTime, useCalendarPreference } from '@/lib/dates';
import { DataTable, type DataTableColumn } from '@/features/ux-kit/data-table';
import { DurationText } from '@/features/ux-kit/duration-text';
import { useReportColumns } from '@/features/pla-analytics/reports/report-columns';
import { eventPagePath } from '@/features/pla-analytics/reports/report-drill';
import { CODING_STATE_LABELS, EVENT_TYPE_LABELS } from '../model/labels';

const causeOf = (event: HandoverEventView) => {
  if (event.physicalType === 'grade_transition') return `${event.fromProduct ?? 'Not recorded'} → ${event.toProduct ?? 'Not recorded'}`;
  return event.reason ?? 'Not coded';
};

/** The coding as status badges (page 40 ruling 12, page 29's words and tones): "Not coded" a warning, coded and "Verified" a success. */
function Coding({ event }: { event: HandoverEventView }) {
  const uncoded = event.codingState === 'uncoded';
  return (
    <span className="flex flex-wrap gap-1">
      <StatusBadge tone={uncoded ? 'warning' : 'success'} icon={toneIcon(uncoded ? 'warning' : 'success')} data-testid="handover-coding">
        {CODING_STATE_LABELS[event.codingState] ?? event.codingState}
      </StatusBadge>
      {event.verified && (
        <StatusBadge tone="success" icon={toneIcon('success')}>
          Verified
        </StatusBadge>
      )}
    </span>
  );
}

/**
 * The loss events of a shift (R2), oldest first: time on the plant clock, cause, duration, coding; an open event reads
 * "Ongoing" (page 40 ruling 11). The whole row opens its event page (ruling 15, owner P01); below 640 px each event stacks (16).
 */
export function HandoverEventsTable({ events, timeZone }: { events: readonly HandoverEventView[]; timeZone: string }) {
  const pref = useCalendarPreference();
  const time = (iso: string) => formatTime(iso, { timeZone, ...pref });
  const all: Array<DataTableColumn<HandoverEventView>> = [
    {
      id: 'time',
      header: 'Time',
      nowrap: true,
      cell: (e) => (
        <span data-testid="handover-event" data-type={e.physicalType}>
          {`${time(e.start)} – ${e.end ? time(e.end) : 'ongoing'}`}
        </span>
      ),
    },
    { id: 'unit', header: 'Unit', cell: (e) => e.unitName ?? 'Not recorded' },
    { id: 'type', header: 'Event', cell: (e) => EVENT_TYPE_LABELS[e.physicalType] ?? e.physicalType },
    { id: 'cause', header: 'Reason / grades', cell: (e) => causeOf(e) },
    { id: 'asset', header: 'Asset', cell: (e) => e.asset ?? 'No asset recorded' },
    { id: 'duration', header: 'Duration', align: 'right', nowrap: true, cell: (e) => (e.seconds === null ? 'Ongoing' : <DurationText seconds={e.seconds} />) },
    { id: 'coding', header: 'Coding', cell: (e) => <Coding event={e} /> },
  ];
  const columns = useReportColumns(all);
  const navigate = useNavigate();
  return (
    <DataTable
      caption="Events of the shift"
      columns={columns}
      rows={[...events]}
      getRowKey={(e) => e.id}
      onRowClick={(e) => navigate(eventPagePath(e.id))}
      rowLabel={(e) => `Open the ${(EVENT_TYPE_LABELS[e.physicalType] ?? e.physicalType).toLowerCase()} on ${e.unitName ?? 'its unit'}`}
      density="compact"
    />
  );
}
