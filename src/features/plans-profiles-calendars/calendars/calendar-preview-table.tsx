import type { CalendarPreviewView, CalendarWarning, ShiftInstancePreview } from '@/api/v2/types/calendars';
import { DataTable, StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { DurationText } from '@/features/ux-kit/duration-text';
import { EXCLUSION_KIND_LABELS, labelOf } from '@/features/ux-kit/labels';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useCalendarPreference, type CalendarPreference } from '@/lib/dates';
import { formatShortDate, formatShortDateTime } from '@/lib/dates/short-date';
import { StatusIcon } from '@/lib/icons';
import { isDstWarning, offsetLabel, offsetsDiffer, warningsByRow, warningsOf, warningText } from '../model/calendar-preview';

/** "Yes", or "Excluded: Planned shutdown, screw change"; the row's warnings under it. */
function Scheduled({ instance, warnings }: { instance: ShiftInstancePreview; warnings: CalendarWarning[] }) {
  const Icon = StatusIcon.warning;
  const excluded = `Excluded: ${labelOf(EXCLUSION_KIND_LABELS, instance.exclusionKind)}${instance.exclusionReason ? `, ${instance.exclusionReason}` : ''}`;
  return (
    <span className="text-xs">
      {instance.isExcluded ? excluded : 'Yes'}
      {warnings.map((warning) => (
        <span key={warning.code} className="mt-1 flex items-center gap-1 text-warning" data-testid="instance-warning" data-code={warning.code}>
          <Icon className="h-3 w-3" aria-hidden="true" />
          {warningText(warning)}
        </span>
      ))}
    </span>
  );
}

interface RowContext {
  pref: CalendarPreference;
  zone: string;
  byRow: Map<string, CalendarWarning[]>;
}

/** The production day, marked when a clock change touches it (`data-dst`). */
function DayCell({ instance, context }: { instance: ShiftInstancePreview; context: RowContext }) {
  const dst = warningsOf(context.byRow, instance).some(isDstWarning);
  return (
    <span data-testid="preview-instance" data-dst={dst || undefined} data-duration={instance.durationSeconds} className={dst ? 'font-medium text-warning' : undefined}>
      {formatShortDate(instance.localDate, context.pref)}
    </span>
  );
}

/** "28 Oct 00:00 – 29 Oct 00:00" on the calendar's clock. */
const intervalText = (i: ShiftInstancePreview, context: RowContext) => {
  const opts = { ...context.pref, timeZone: context.zone };
  return `${formatShortDateTime(i.utcStart, opts)} – ${formatShortDateTime(i.utcEnd, opts)}`;
};

const offsetText = (i: ShiftInstancePreview) => `${offsetLabel(i.utcOffsetStart)}${i.utcOffsetEnd !== i.utcOffsetStart ? ` → ${offsetLabel(i.utcOffsetEnd)}` : ''}`;

function wideColumns(context: RowContext, withOffset: boolean): DataTableColumn<ShiftInstancePreview>[] {
  return [
    { id: 'date', header: 'Production day', nowrap: true, cell: (i) => <DayCell instance={i} context={context} /> },
    { id: 'shift', header: 'Shift', cell: (i) => i.shiftName },
    { id: 'interval', header: 'Interval', nowrap: true, cell: (i) => <span className="text-xs">{intervalText(i, context)}</span> },
    ...(withOffset ? [{ id: 'offset', header: 'UTC offset', nowrap: true, cell: offsetText }] : []),
    { id: 'duration', header: 'Duration', align: 'right', nowrap: true, cell: (i) => <DurationText seconds={i.durationSeconds} /> },
    { id: 'scheduled', header: 'Scheduled', cell: (i) => <Scheduled instance={i} warnings={warningsOf(context.byRow, i)} /> },
  ];
}

/** Below 640 px: the day and shift; the interval (and offset); the duration; scheduled and warnings. */
function stackedColumn(context: RowContext, withOffset: boolean): DataTableColumn<ShiftInstancePreview> {
  return {
    id: 'shift',
    header: 'Shift',
    cell: (i) => (
      <StackedCell
        lines={[
          { parts: [<DayCell key="day" instance={i} context={context} />, i.shiftName], tone: 'strong' },
          { parts: [intervalText(i, context), ...(withOffset ? [offsetText(i)] : [])], keepWhole: true },
          { parts: [<DurationText key="duration" seconds={i.durationSeconds} />, <Scheduled key="scheduled" instance={i} warnings={warningsOf(context.byRow, i)} />] },
        ]}
      />
    ),
  };
}

/**
 * Previewed shifts (page 52 ruling 20), 20 per page: Production day · Shift · Interval · Duration · Scheduled, with the UTC
 * offset column only when an offset changes inside the preview; stacked on a phone. Durations are the server's.
 */
export function CalendarPreviewTable({ preview }: { preview: CalendarPreviewView }) {
  const context: RowContext = { pref: useCalendarPreference(), zone: preview.timezone, byRow: warningsByRow(preview.warnings) };
  const wide = useMediaQuery('(min-width: 640px)', true);
  const withOffset = offsetsDiffer(preview);
  return (
    <div data-testid="calendar-preview-table">
      <DataTable
        caption="Previewed shifts"
        columns={wide ? wideColumns(context, withOffset) : [stackedColumn(context, withOffset)]}
        rows={preview.instances}
        getRowKey={(i) => `${i.utcStart}-${i.shiftName}`}
        density="compact"
      />
    </div>
  );
}
