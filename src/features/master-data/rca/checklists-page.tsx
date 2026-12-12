import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/features/ux-kit/controls/button';
import { DataTable, StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { Section } from '@/features/ux-kit/page-layout';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { ActionIcon } from '@/lib/icons';
import type { VerificationChecklistView } from '../api/master-data-types';
import { VERIFICATION_CHECKLISTS } from '../api/record-resource';
import { usePrefetchRecord, useRecordPage } from '../api/use-record-queries';
import { BulkRetireButton } from '../components/bulk-retire-button';
import { ListBand } from '../components/list-band';
import { MasterDataLayout } from '../components/master-data-layout';
import { RecordLink } from '../components/record-link';
import { RecordStatusBadge } from '../components/record-status-badge';
import { listQueryOf, useListFilters } from '../hooks/use-list-filters';
import { useRecordBackHref } from '../hooks/use-record-back-href';
import { useRefreshRcaSettings } from '../hooks/use-refresh-rca-settings';
import { useRowSelection } from '../hooks/use-row-selection';
import { libraryEmptyOf } from './library-empty';
import { checklistsHelp } from './rca-library-help';
import { useRcaLibraryAccess } from './use-rca-library-access';

type Checklist = VerificationChecklistView;
type Column = DataTableColumn<Checklist>;

interface ColumnInput {
  selectColumn: Column | null;
  withStatus: boolean;
  wide: boolean;
  hrefOf: (id: string) => string;
}

/** Code · Name · Items, Status only for "Active and retired"; no color dot (Ask 54.3); stacked below 640 px. */
function useColumns({ selectColumn, withStatus, wide, hrefOf }: ColumnInput): Column[] {
  const prefetch = usePrefetchRecord(VERIFICATION_CHECKLISTS);
  const name = (c: Checklist) => (
    <RecordLink to={hrefOf(c.id)} onPrefetch={() => prefetch(c.id)}>
      {c.name}
    </RecordLink>
  );
  const status = (c: Checklist) => <RecordStatusBadge retired={!c.isActive} />;
  const items = (c: Checklist) => (c.items.length === 0 ? 'No items' : `${c.items.length} ${c.items.length === 1 ? 'item' : 'items'}`);
  if (!wide) {
    const cell = (c: Checklist) => <StackedCell lines={[{ parts: [name(c)], tone: 'strong', badge: withStatus ? status(c) : undefined }, { parts: [<span key="code" className="font-mono">{c.code}</span>, items(c)], tone: 'muted' }]} />;
    return [...(selectColumn ? [selectColumn] : []), { id: 'name', header: 'Checklist', cell }];
  }
  return [
    ...(selectColumn ? [selectColumn] : []),
    { id: 'code', header: 'Code', cell: (c) => <span className="font-mono">{c.code}</span>, nowrap: true },
    { id: 'name', header: 'Name', cell: name },
    { id: 'items', header: 'Items', align: 'right', cell: (c) => c.items.length },
    ...(withStatus ? [{ id: 'status', header: 'Status', cell: status }] : []),
  ];
}

/**
 * `/master-data/rca/checklists` (page 54): verification checklists of the plant, 20 per page, in the list band and one
 * framed card with Retire selected · Add checklist and its help (which says no investigation reads them yet, Ask 54.2).
 */
export function ChecklistsPage() {
  const navigate = useNavigate();
  const { filters, update } = useListFilters();
  const { alsoAllowed, canWrite } = useRcaLibraryAccess();
  const refresh = useRefreshRcaSettings();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const hrefOf = useRecordBackHref('/master-data/rca/checklists');
  const checklists = useRecordPage<Checklist>(VERIFICATION_CHECKLISTS, listQueryOf(filters));
  const selection = useRowSelection<Checklist>((checklist) => checklist.name);
  const columns = useColumns({ selectColumn: canWrite ? selection.column : null, withStatus: filters.status === 'all', wide, hrefOf });
  const actions = canWrite ? (
    <>
      <BulkRetireButton source={VERIFICATION_CHECKLISTS} ids={selection.selected} what="checklists" onDone={async () => (selection.clear(), refresh())} />
      <Button asChild>
        <Link to="/master-data/rca/checklists/new">
          <ActionIcon.add aria-hidden="true" className="mr-2 h-4 w-4" />
          Add checklist
        </Link>
      </Button>
    </>
  ) : undefined;
  return (
    <MasterDataLayout title="Verification checklists" eyebrow="Configuration" alsoAllowed={alsoAllowed}>
      <ListBand label="Checklists scope" filters={filters} onChange={update} searchLabel="Search checklists" testId="rca-checklists-band" />
      <Section framed title="Checklists" help={checklistsHelp()} actions={actions} attributes={{ 'data-testid': 'rca-checklists' }}>
        <DataTable
          caption="Verification checklists"
          columns={columns}
          rows={checklists.rows}
          getRowKey={(checklist) => checklist.id}
          onRowClick={(checklist) => navigate(hrefOf(checklist.id))}
          rowsHaveLink
          pager={checklists.pager}
          status={checklists.status}
          empty={libraryEmptyOf('checklist', filters)}
        />
      </Section>
    </MasterDataLayout>
  );
}
