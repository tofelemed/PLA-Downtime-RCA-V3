import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/features/ux-kit/controls/button';
import { DataTable, StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { Section } from '@/features/ux-kit/page-layout';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { ActionIcon } from '@/lib/icons';
import type { VerificationChecklistView } from '../api/master-data-types';
import { VERIFICATION_CHECKLISTS } from '../api/record-resource';
import { useRecordPage } from '../api/use-record-queries';
import { BulkRetireButton } from '../components/bulk-retire-button';
import { RecordStatusBadge } from '../components/record-status-badge';
import { listQueryOf, useListFilters } from '../hooks/use-list-filters';
import { useRecordBackHref } from '../hooks/use-record-back-href';
import { useRefreshRcaSettings } from '../hooks/use-refresh-rca-settings';
import { useRowSelection } from '../hooks/use-row-selection';
import { ListFilterFields } from '../plant-equipment/list-filters';
import { libraryEmptyOf } from './library-empty';
import { RcaLibraryPage } from './rca-library-layout';
import { useRcaLibraryAccess } from './use-rca-library-access';

type Checklist = VerificationChecklistView;
type Column = DataTableColumn<Checklist>;

const SORTS = { code: 'Code (A–Z)', name: 'Name (A–Z)', '-createdAt': 'Newest first' } as const;

interface ColumnInput {
  selectColumn: Column | null;
  withStatus: boolean;
  wide: boolean;
}

const codeOf = (c: Checklist) => <span className="font-mono">{c.code}</span>;
/** The name alone in its cell, the description on hover (owner 14 Dec 2026: one value per cell). */
const nameOf = (c: Checklist) => <span title={c.description ?? undefined}>{c.name}</span>;
const statusOf = (c: Checklist) => <RecordStatusBadge retired={!c.isActive} />;
const itemsText = (c: Checklist) => (c.items.length === 0 ? 'No items' : `${c.items.length} ${c.items.length === 1 ? 'item' : 'items'}`);

/** Code · Name · Items, Status only for "Active and retired"; no color dot (Ask 54.3); stacked below 640 px. */
function columnsOf({ selectColumn, withStatus, wide }: ColumnInput): Column[] {
  const select = selectColumn ? [selectColumn] : [];
  if (!wide) {
    const cell = (c: Checklist) => <StackedCell lines={[{ parts: [nameOf(c)], badge: withStatus ? statusOf(c) : undefined }, { parts: [codeOf(c), itemsText(c)], tone: 'muted' }]} />;
    return [...select, { id: 'name', header: 'Checklist', cell }];
  }
  return [
    ...select,
    { id: 'code', header: 'Code', cell: codeOf, nowrap: true },
    { id: 'name', header: 'Name', cell: nameOf },
    { id: 'items', header: 'Items', align: 'right', cell: (c) => c.items.length },
    ...(withStatus ? [{ id: 'status', header: 'Status', cell: statusOf }] : []),
  ];
}

/** "New checklist" (primary, small) at the right end of the card head. */
function NewChecklist() {
  return (
    <Button size="sm" asChild>
      <Link to="/master-data/rca/checklists/new">
        <ActionIcon.add aria-hidden="true" />
        New checklist
      </Link>
    </Button>
  );
}

/**
 * `/master-data/rca/checklists` (Configuration › RCA library › Verification checklists, owner 14 Dec 2026): one card,
 * its filters on the left of the head and Retire selected · New checklist at its right end; 20 per page; the whole row
 * opens the checklist.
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
  const columns = columnsOf({ selectColumn: canWrite ? selection.column : null, withStatus: filters.status === 'all', wide });
  const filterFields = <ListFilterFields label="Checklists filters" filters={filters} onChange={update} searchLabel="Search checklists" sortLabels={SORTS} testId="rca-checklists-band" />;
  const actions = canWrite ? (
    <>
      <BulkRetireButton source={VERIFICATION_CHECKLISTS} ids={selection.selected} what="checklists" onDone={async () => (selection.clear(), refresh())} />
      <NewChecklist />
    </>
  ) : undefined;
  return (
    <RcaLibraryPage alsoAllowed={alsoAllowed} readOnly={!canWrite}>
      <Section framed title="Verification checklists" titleAside={filterFields} actions={actions} attributes={{ 'data-testid': 'rca-checklists' }}>
        <DataTable
          caption="Verification checklists"
          columns={columns}
          rows={checklists.rows}
          getRowKey={(checklist) => checklist.id}
          onRowClick={(checklist) => navigate(hrefOf(checklist.id))}
          rowLabel={(checklist) => `Open checklist ${checklist.name}`}
          pager={checklists.pager}
          status={checklists.status}
          empty={libraryEmptyOf('checklist', filters)}
        />
      </Section>
    </RcaLibraryPage>
  );
}
