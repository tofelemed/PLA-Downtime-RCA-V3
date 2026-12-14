import { useMemo } from 'react';
import { useEventPickerPage } from '@/api/v2/queries/rca-pickers';
import type { ProductionEventView } from '@/api/v2/types/events';
import { DataTable, StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { humanize } from '@/features/ux-kit/labels';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { hasWindow, pickerWindow, type LinkPickerFilters } from '../model/link-picker';
import { useRcaFormat } from '../use-rca-format';
import { useUnitNames } from '../use-unit-names';
import { plantWords } from './link-reason';
import { LinkRowButton, type PickerProps } from './link-row-button';

interface Context extends Pick<PickerProps, 'onLink' | 'busy' | 'linkedIds'> {
  dateTime: (value: string | null) => string;
  unitName: (id: string | null) => string;
  /** from 640 px every column; below it one stacked column (page 19 ruling 40) */
  wide: boolean;
}

const linkButton = (event: ProductionEventView, context: Context) => (
  <LinkRowButton targetId={event.id} label={`Link event from ${context.dateTime(event.startTime)}`} {...context} />
);

/** Below 640 px: start · unit; kind; description; then Link. */
function stackedColumn(context: Context): DataTableColumn<ProductionEventView> {
  return {
    id: 'event',
    header: 'Event',
    cell: (event) => (
      <StackedCell
        lines={[
          { parts: [context.dateTime(event.startTime), context.unitName(event.unitId)], tone: 'strong' },
          { parts: [humanize(event.classification.physicalType)], tone: 'muted' },
          { parts: event.description ? [plantWords(event.description)] : [] },
        ]}
        action={linkButton(event, context)}
      />
    ),
  };
}

function columnsOf(context: Context): DataTableColumn<ProductionEventView>[] {
  if (!context.wide) return [stackedColumn(context)];
  return [
    { id: 'start', header: 'Start', cell: (event) => context.dateTime(event.startTime), nowrap: true },
    { id: 'unit', header: 'Unit', cell: (event) => context.unitName(event.unitId) },
    { id: 'kind', header: 'Kind', cell: (event) => humanize(event.classification.physicalType) },
    { id: 'description', header: 'Description', cell: (event) => <span className="line-clamp-2">{event.description ? plantWords(event.description) : '—'}</span> },
    {
      id: 'link',
      header: <span className="sr-only">Link</span>,
      cell: (event) => linkButton(event, context),
    },
  ];
}

/** Production events of the window (`GET /v2/production-events`), newest first; "Link" adds one with its evidence package. */
export function EventLinkPicker({ filters, onLink, busy, linkedIds }: PickerProps & { filters: LinkPickerFilters }) {
  const { shortDateTime: dateTime, timezone } = useRcaFormat();
  const { unitName } = useUnitNames();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const paged = useEventPickerPage({
    ...(hasWindow(filters) ? pickerWindow(filters, timezone) : {}),
    unitIds: filters.unitId ? [filters.unitId] : undefined,
    reasonIds: filters.reasonCodeId ? [filters.reasonCodeId] : undefined,
    q: filters.q.trim() || undefined,
  });
  const columns = useMemo(() => columnsOf({ dateTime, unitName, onLink, busy, linkedIds, wide }), [dateTime, unitName, onLink, busy, linkedIds, wide]);
  return (
    <div data-testid="event-link-picker">
      <DataTable
        caption="Production events"
        columns={columns}
        rows={paged.rows}
        getRowKey={(event) => event.id}
        pager={paged.pager}
        status={paged.status}
        empty={{ title: 'No events', text: 'No production event matches these filters.' }}
      />
    </div>
  );
}
