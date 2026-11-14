import type { IngestionExceptionView } from '@/api/v2/types/integrations';
import { StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { plural } from '@/features/ux-kit/format/plural';
import { SourceRef } from '../components/source-ref';
import { exceptionFacts, exceptionSummary } from '../model/exception-flow';
import { ExceptionStateBadge, ProblemLink } from './quarantine-cells';

export interface QuarantineColumnContext {
  wide: boolean;
  from: string;
  nameOf: (id: string) => string;
  prefetch: (id: string) => void;
  /** the short plant form ("28 Oct 16:30") */
  shortDateTime: (iso: string | null) => string;
}

function wideColumns(context: QuarantineColumnContext): DataTableColumn<IngestionExceptionView>[] {
  return [
    { id: 'problem', header: 'Problem', cell: (item) => <ProblemLink item={item} context={context} /> },
    { id: 'connection', header: 'Connection', cell: (item) => <span>{context.nameOf(item.connectionId)}</span> },
    { id: 'source', header: 'Source object', cell: (item) => <SourceRef value={item.sourceObjectId} /> },
    { id: 'what', header: 'Detail', cell: (item) => <span className="block max-w-56 truncate text-xs" title={exceptionSummary(item)}>{exceptionSummary(item)}</span> },
    { id: 'occurrences', header: 'Occurrences', align: 'right', nowrap: true, cell: (item) => item.occurrences },
    { id: 'lastSeen', header: 'Last seen', nowrap: true, cell: (item) => context.shortDateTime(item.lastSeen) },
    { id: 'state', header: 'State', nowrap: true, cell: (item) => <ExceptionStateBadge state={item.state} /> },
  ];
}

/** One stacked phone row: problem and state · connection · source object · detail · occurrences and last seen. */
function stackedColumn(context: QuarantineColumnContext): DataTableColumn<IngestionExceptionView> {
  const cell = (item: IngestionExceptionView) => (
    <StackedCell
      lines={[
        { parts: [<ProblemLink key="problem" item={item} context={context} />], badge: <ExceptionStateBadge state={item.state} />, tone: 'strong' },
        { parts: [context.nameOf(item.connectionId)], tone: 'muted' },
        { parts: [<SourceRef key="source" value={item.sourceObjectId} />] },
        { parts: exceptionFacts(item).map((fact) => fact.value), tone: 'muted' },
        { parts: [`${plural(item.occurrences, 'occurrence', 'occurrences')} · last ${context.shortDateTime(item.lastSeen)}`], tone: 'muted', keepWhole: true },
      ]}
    />
  );
  return { id: 'problem', header: 'Problem', cell };
}

/** The quarantine list's columns (page 56 rulings 10–12): seven from 640 px, one stacked column below. */
export function quarantineColumns(context: QuarantineColumnContext): DataTableColumn<IngestionExceptionView>[] {
  return context.wide ? wideColumns(context) : [stackedColumn(context)];
}
