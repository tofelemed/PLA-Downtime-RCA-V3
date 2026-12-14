import { DataTable, StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import type { RcaCauseView } from '../api/master-data-types';
import { RCA_CAUSES } from '../api/record-resource';
import { useRecordPage } from '../api/use-record-queries';
import { RecordStatusBadge } from '../components/record-status-badge';
import { listQueryOf, type ListFilters } from '../hooks/use-list-filters';
import { CauseActions, type CauseAction } from './cause-actions';
import { CauseDescription } from './cause-description';
import { libraryEmptyOf } from './library-empty';

type Column = DataTableColumn<RcaCauseView>;

export interface CauseSearchProps {
  filters: ListFilters;
  canWrite: boolean;
  onAction: (cause: RcaCauseView, action: CauseAction) => void;
}

const codeOf = (cause: RcaCauseView) => <span className="font-mono">{cause.code}</span>;
/** The description in its own column (owner 14 Dec 2026: one value per cell; read-only for every reader, owner D28). */
const descriptionOf = (cause: RcaCauseView) => <CauseDescription cause={cause} />;
// the category is a classification: one neutral badge (page 54 ruling 9)
const categoryOf = (cause: RcaCauseView) => (cause.category ? <StatusBadge tone="neutral">{cause.category}</StatusBadge> : 'Not set');

/** Code · Name · Category · Description · Status only for "Active and retired" (ruling 7) · actions for writers. */
function wideColumns({ filters, canWrite, onAction }: CauseSearchProps): Column[] {
  return [
    { id: 'code', header: 'Code', cell: codeOf, nowrap: true },
    { id: 'name', header: 'Name', cell: (cause) => cause.name },
    { id: 'category', header: 'Category', cell: categoryOf },
    { id: 'description', header: 'Description', cell: descriptionOf },
    ...(filters.status === 'all' ? [{ id: 'status', header: 'Status', cell: (cause: RcaCauseView) => <RecordStatusBadge retired={!cause.isActive} /> }] : []),
    ...(canWrite ? [{ id: 'actions', header: '', headerLabel: 'Actions', align: 'right' as const, cell: (cause: RcaCauseView) => <CauseActions cause={cause} onAction={onAction} /> }] : []),
  ];
}

/** Below 640 px (page 54 W12): the name; code · category, with the status when shown; the description; the actions last. */
function stackedColumn({ filters, canWrite, onAction }: CauseSearchProps): Column {
  return {
    id: 'cause',
    header: 'Cause',
    cell: (cause) => (
      <StackedCell
        testId="cause-stacked"
        lines={[
          { parts: [cause.name] },
          { parts: [codeOf(cause), categoryOf(cause)], badge: filters.status === 'all' ? <RecordStatusBadge retired={!cause.isActive} /> : undefined },
          ...(cause.description ? [{ parts: [<CauseDescription key="description" cause={cause} />] }] : []),
        ]}
        action={canWrite ? <CauseActions cause={cause} onAction={onAction} /> : undefined}
      />
    ),
  };
}

/** Matching causes at any level, as a flat table (page 54 W12); its empty text once. */
export function CauseSearch(props: CauseSearchProps) {
  const wide = useMediaQuery('(min-width: 640px)', true);
  const found = useRecordPage<RcaCauseView>(RCA_CAUSES, listQueryOf(props.filters));
  return (
    <DataTable
      caption="Matching causes"
      columns={wide ? wideColumns(props) : [stackedColumn(props)]}
      rows={found.rows}
      getRowKey={(cause) => cause.id}
      pager={found.pager}
      status={found.status}
      empty={libraryEmptyOf('cause', props.filters)}
    />
  );
}
