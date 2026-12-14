import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/features/ux-kit/controls/button';
import { DataTable, StackedCell, type DataTableColumn } from '@/features/ux-kit/data-table';
import { Section } from '@/features/ux-kit/page-layout';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { ActionIcon } from '@/lib/icons';
import type { RcaTemplateView } from '../api/master-data-types';
import { RCA_TEMPLATES } from '../api/record-resource';
import { useRecordPage } from '../api/use-record-queries';
import { BulkRetireButton } from '../components/bulk-retire-button';
import { ImportExportButtons } from '../components/import-export-buttons';
import { RecordStatusBadge } from '../components/record-status-badge';
import { listQueryOf, useListFilters } from '../hooks/use-list-filters';
import { useRecordBackHref } from '../hooks/use-record-back-href';
import { useRefreshRcaSettings } from '../hooks/use-refresh-rca-settings';
import { useRowSelection } from '../hooks/use-row-selection';
import { ListFilterFields } from '../plant-equipment/list-filters';
import { libraryEmptyOf } from './library-empty';
import { RcaLibraryPage } from './rca-library-layout';
import { exportTemplates, importTemplates } from './rca-transfer';
import { useRcaLibraryAccess } from './use-rca-library-access';

const SORTS = { name: 'Name (A–Z)', '-createdAt': 'Newest first' } as const;

type Column = DataTableColumn<RcaTemplateView>;

interface ColumnInput {
  selectColumn: Column | null;
  /** Status only with "Active and retired" (a column constant across rows goes, ruling 7) */
  withStatus: boolean;
  wide: boolean;
}

/** The name alone in its cell, the description on hover (owner 14 Dec 2026: one value per cell). */
const nameOf = (t: RcaTemplateView) => <span title={t.description ?? undefined}>{t.name}</span>;
const statusOf = (t: RcaTemplateView) => <RecordStatusBadge retired={!t.isActive} />;
const countsText = (t: RcaTemplateView) => `${t.nodeCount} ${t.nodeCount === 1 ? 'node' : 'nodes'} · ${t.checklistIds.length} ${t.checklistIds.length === 1 ? 'checklist' : 'checklists'}`;

/** Wide: Name · Category · Logic tree nodes · Checklists (· Status); one stacked column below 640 px. */
function columnsOf({ selectColumn, withStatus, wide }: ColumnInput): Column[] {
  const select = selectColumn ? [selectColumn] : [];
  if (!wide) {
    const cell = (t: RcaTemplateView) => (
      <StackedCell lines={[{ parts: [nameOf(t)], badge: withStatus ? statusOf(t) : undefined }, { parts: [t.category ?? 'No category'], tone: 'muted' }, { parts: [countsText(t)], tone: 'muted' }]} />
    );
    return [...select, { id: 'name', header: 'Template', cell }];
  }
  return [
    ...select,
    { id: 'name', header: 'Name', cell: nameOf },
    { id: 'category', header: 'Category', cell: (t) => t.category ?? 'Not set' },
    { id: 'nodes', header: 'Logic tree nodes', align: 'right', cell: (t) => t.nodeCount },
    { id: 'checklists', header: 'Checklists', align: 'right', cell: (t) => t.checklistIds.length },
    ...(withStatus ? [{ id: 'status', header: 'Status', cell: statusOf }] : []),
  ];
}

/** "New template" (primary, small) at the right end of the card head. */
function NewTemplate() {
  return (
    <Button size="sm" asChild>
      <Link to="/master-data/rca/templates/new">
        <ActionIcon.add aria-hidden="true" />
        New template
      </Link>
    </Button>
  );
}

/**
 * `/master-data/rca/templates` (Configuration › RCA library › RCA templates, owner 14 Dec 2026): one card, its filters on
 * the left of the head, Export · Import · Retire selected · New template at its right end; the whole row opens the
 * template. RCA writers read it, master-data writers change it (Ask 54.1).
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
  const columns = columnsOf({ selectColumn: canWrite ? selection.column : null, withStatus: filters.status === 'all', wide });
  const importFile = async (file: File) => {
    const result = await importTemplates(file);
    await refresh();
    return result;
  };
  const filterFields = <ListFilterFields label="Templates filters" filters={filters} onChange={update} searchLabel="Search templates" sortLabels={SORTS} testId="rca-templates-band" />;
  const actions = (
    <>
      <ImportExportButtons what="RCA templates" onExport={exportTemplates} onImport={canWrite ? importFile : undefined} skipReason="invalid or already used name" />
      {canWrite && <BulkRetireButton source={RCA_TEMPLATES} ids={selection.selected} what="templates" onDone={async () => (selection.clear(), refresh())} />}
      {canWrite && <NewTemplate />}
    </>
  );
  return (
    <RcaLibraryPage alsoAllowed={alsoAllowed} readOnly={!canWrite}>
      <Section framed title="RCA templates" titleAside={filterFields} actions={actions} attributes={{ 'data-testid': 'rca-templates' }}>
        <DataTable
          caption="RCA templates"
          columns={columns}
          rows={templates.rows}
          getRowKey={(template) => template.id}
          onRowClick={(template) => navigate(hrefOf(template.id))}
          rowLabel={(template) => `Open template ${template.name}`}
          pager={templates.pager}
          status={templates.status}
          empty={libraryEmptyOf('template', filters)}
        />
      </Section>
    </RcaLibraryPage>
  );
}
