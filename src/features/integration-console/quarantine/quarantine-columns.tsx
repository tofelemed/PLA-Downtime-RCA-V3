import type { IngestionExceptionView } from '@/api/v2/types/integrations';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { plural } from '@/features/ux-kit/format/plural';
import { ExceptionStateBadge, ProblemText, SourceObjectText } from './quarantine-cells';

export interface QuarantineColumnContext {
  wide: boolean;
  nameOf: (id: string) => string;
  prefetch: (id: string) => void;
  /** the short plant form ("28 Oct 16:30") */
  shortDateTime: (iso: string | null) => string;
}

type Column = DataTableColumn<IngestionExceptionView>;

/** Problem · Connection · Source object · Occurrences · Last seen · State (owner 14 Dec 2026: one value per cell; the detail is on the message's page). */
function wideColumns(context: QuarantineColumnContext): Column[] {
  return [
    { id: 'problem', header: 'Problem', cell: (item) => <ProblemText item={item} prefetch={context.prefetch} /> },
    { id: 'connection', header: 'Connection', cell: (item) => context.nameOf(item.connectionId) },
    { id: 'source', header: 'Source object', cell: (item) => <SourceObjectText value={item.sourceObjectId} /> },
    { id: 'occurrences', header: 'Occurrences', align: 'right', nowrap: true, cell: (item) => item.occurrences },
    { id: 'lastSeen', header: 'Last seen', nowrap: true, cell: (item) => context.shortDateTime(item.lastSeen) },
    { id: 'state', header: 'State', nowrap: true, cell: (item) => <ExceptionStateBadge state={item.state} /> },
  ];
}

/** One stacked phone row: problem and state · connection · source object · occurrences and last seen. */
function stackedColumn(context: QuarantineColumnContext): Column {
  const cell = (item: IngestionExceptionView) => (
    <StackedCell
      lines={[
        { parts: [<ProblemText key="problem" item={item} prefetch={context.prefetch} />], badge: <ExceptionStateBadge state={item.state} /> },
        { parts: [context.nameOf(item.connectionId)], tone: 'muted' },
        { parts: [<SourceObjectText key="source" value={item.sourceObjectId} />] },
        { parts: [`${plural(item.occurrences, 'occurrence', 'occurrences')} · last ${context.shortDateTime(item.lastSeen)}`], tone: 'muted', keepWhole: true },
      ]}
    />
  );
  return { id: 'problem', header: 'Problem', cell };
}

/** The Rejected messages columns: six from 640 px, one stacked column below. */
export function quarantineColumns(context: QuarantineColumnContext): Column[] {
  return context.wide ? wideColumns(context) : [stackedColumn(context)];
}
