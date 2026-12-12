import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/features/ux-kit/controls/button';
import { DataTable, StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { Section } from '@/features/ux-kit/page-layout';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { ActionIcon } from '@/lib/icons';
import type { RcaTemplateView } from '../api/master-data-types';
import { RCA_TEMPLATES } from '../api/record-resource';
import { usePrefetchRecord, useRecordPage } from '../api/use-record-queries';
import { BulkRetireButton } from '../components/bulk-retire-button';
import { ImportExportButtons } from '../components/import-export-buttons';
import { ListBand } from '../components/list-band';
import { MasterDataLayout } from '../components/master-data-layout';
import { RecordLink } from '../components/record-link';
import { RecordStatusBadge } from '../components/record-status-badge';
import { listQueryOf, useListFilters } from '../hooks/use-list-filters';
import { useRecordBackHref } from '../hooks/use-record-back-href';
import { useRefreshRcaSettings } from '../hooks/use-refresh-rca-settings';
import { useRowSelection } from '../hooks/use-row-selection';
import { libraryEmptyOf } from './library-empty';
import { exportTemplates, importTemplates } from './rca-transfer';
import { templatesHelp } from './rca-library-help';
import { useRcaLibraryAccess } from './use-rca-library-access';

const SORTS = { name: 'Name (A–Z)', '-createdAt': 'Newest first' } as const;

type Column = DataTableColumn<RcaTemplateView>;

interface ColumnInput {
  selectColumn: Column | null;
  /** Status only with "Active and retired" (a column constant across rows goes, ruling 7) */
  withStatus: boolean;
  wide: boolean;
  hrefOf: (id: string) => string;
}

const countsText = (t: RcaTemplateView) => `${t.nodeCount} ${t.nodeCount === 1 ? 'node' : 'nodes'} · ${t.checklistIds.length} ${t.checklistIds.length === 1 ? 'checklist' : 'checklists'}`;

function useColumns({ selectColumn, withStatus, wide, hrefOf }: ColumnInput): Column[] {
  const prefetch = usePrefetchRecord(RCA_TEMPLATES);
  const name = (t: RcaTemplateView) => (
    <RecordLink to={hrefOf(t.id)} onPrefetch={() => prefetch(t.id)}>
      {t.name}
    </RecordLink>
  );
  const status = (t: RcaTemplateView) => <RecordStatusBadge retired={!t.isActive} />;
  if (!wide) {
    const cell = (t: RcaTemplateView) => (
      <StackedCell lines={[{ parts: [name(t)], tone: 'strong', badge: withStatus ? status(t) : undefined }, { parts: [t.category ?? 'No category'], tone: 'muted' }, { parts: [countsText(t)], tone: 'muted' }]} />
    );
    return [...(selectColumn ? [selectColumn] : []), { id: 'name', header: 'Template', cell }];
  }
  return [
    ...(selectColumn ? [selectColumn] : []),
    { id: 'name', header: 'Name', cell: name },
    { id: 'category', header: 'Category', cell: (t) => t.category ?? 'Not set' },
    { id: 'nodes', header: 'Logic tree nodes', align: 'right', cell: (t) => t.nodeCount },
    { id: 'checklists', header: 'Checklists', align: 'right', cell: (t) => t.checklistIds.length },
    ...(withStatus ? [{ id: 'status', header: 'Status', cell: status }] : []),
  ];
}

/**
 * `/master-data/rca/templates` (page 54): the eyebrow and the title, the list band, one framed card with Export · Import
 * · Retire selected · Add template and its one help; RCA writers open it, master-data writers change it (Ask 54.1).
 */
export function RcaTemplatesPage() {
  const navigate = useNavigate();
  const { filters, update } = useListFilters('name');
  const { alsoAllowed, canWrite } = useRcaLibraryAccess();
  const refresh = useRefreshRcaSettings();
  const wide = useMediaQuery('(min-width: 640px)', true);
  const hrefOf = useRecordBackHref('/master-data/rca/templates');
  const templates = useRecordPage<RcaTemplateView>(RCA_TEMPLATES, listQueryOf(filters));
  const selection = useRowSelection<RcaTemplateView>((template) => template.name);
  const columns = useColumns({ selectColumn: canWrite ? selection.column : null, withStatus: filters.status === 'all', wide, hrefOf });
  const importFile = async (file: File) => {
    const result = await importTemplates(file);
    await refresh();
    return result;
  };
  const actions = (
    <>
      <ImportExportButtons what="RCA templates" onExport={exportTemplates} onImport={canWrite ? importFile : undefined} skipReason="invalid or already used name" />
      {canWrite && <BulkRetireButton source={RCA_TEMPLATES} ids={selection.selected} what="templates" onDone={async () => (selection.clear(), refresh())} />}
      {canWrite && (
        <Button asChild>
          <Link to="/master-data/rca/templates/new">
            <ActionIcon.add aria-hidden="true" className="mr-2 h-4 w-4" />
            Add template
          </Link>
        </Button>
      )}
    </>
  );
  return (
    <MasterDataLayout title="RCA templates" eyebrow="Configuration" alsoAllowed={alsoAllowed}>
      <ListBand label="Templates scope" filters={filters} onChange={update} searchLabel="Search templates" sortLabels={SORTS} testId="rca-templates-band" />
      <Section framed title="Templates" help={templatesHelp()} actions={actions} attributes={{ 'data-testid': 'rca-templates' }}>
        <DataTable
          caption="RCA templates"
          columns={columns}
          rows={templates.rows}
          getRowKey={(template) => template.id}
          onRowClick={(template) => navigate(hrefOf(template.id))}
          rowsHaveLink
          pager={templates.pager}
          status={templates.status}
          empty={libraryEmptyOf('template', filters)}
        />
      </Section>
    </MasterDataLayout>
  );
}
