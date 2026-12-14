import { useState } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { ListPager } from '@/features/ux-kit/data-table';
import { DataState } from '@/features/ux-kit/data-state';
import { friendlyToastContent } from '@/features/ux-kit/errors';
import { Section } from '@/features/ux-kit/page-layout';
import { useMediaQuery } from '@/features/ux-kit/use-media-query';
import { useToast } from '@/hooks/use-toast';
import { ActionIcon } from '@/lib/icons';
import type { RcaCauseView } from '../api/master-data-types';
import { RCA_CAUSES } from '../api/record-resource';
import { useRecordLifecycle } from '../api/use-record-commands';
import { useRecordPage } from '../api/use-record-queries';
import { ImportExportButtons } from '../components/import-export-buttons';
import { listQueryOf, useListFilters, type ListFilters } from '../hooks/use-list-filters';
import { useRefreshRcaSettings } from '../hooks/use-refresh-rca-settings';
import { ListFilterFields } from '../plant-equipment/list-filters';
import type { CauseAction } from './cause-actions';
import { CauseDialogs, type PendingCause } from './cause-dialogs';
import { CauseNode } from './cause-node';
import { CauseSearch } from './cause-search';
import { CauseTreeHead } from './cause-tree-grid';
import { libraryEmptyOf } from './library-empty';
import { RcaLibraryPage } from './rca-library-layout';
import { exportCauses, importCauses } from './rca-transfer';
import { useRcaLibraryAccess } from './use-rca-library-access';

const SORTS = { code: 'Code (A–Z)', name: 'Name (A–Z)' } as const;

interface ViewProps {
  filters: ListFilters;
  canWrite: boolean;
  onAction: (cause: RcaCauseView, action: CauseAction) => void;
}

/** Top-level causes, 20 per page, under the grey column head; each opens to its sub-causes. */
function CauseTree({ filters, canWrite, onAction }: ViewProps) {
  const wide = useMediaQuery('(min-width: 640px)', true);
  const roots = useRecordPage<RcaCauseView>(RCA_CAUSES, { ...listQueryOf(filters), rootsOnly: true });
  if (roots.status.isLoading) return <DataState state="loading" />;
  if (roots.status.isError) return <DataState state="error" error={roots.status.error} onRetry={roots.status.onRetry} />;
  if (roots.rows.length === 0) return <DataState state="empty" detail={libraryEmptyOf('cause', filters).text} />;
  return (
    <>
      {wide && <CauseTreeHead withActions={canWrite} />}
      <ul aria-label="Cause library">
        {roots.rows.map((cause) => (
          <CauseNode key={cause.id} cause={cause} depth={0} status={filters.status} canWrite={canWrite} onAction={onAction} />
        ))}
      </ul>
      <ListPager pager={roots.pager} label="Cause library pages" />
    </>
  );
}

/** A cause's row action: restore at once (a toast says how it went), the others through their dialog. */
function useCauseActions() {
  const { toast } = useToast();
  const restore = useRecordLifecycle<RcaCauseView>(RCA_CAUSES, 'restore');
  const [pending, setPending] = useState<PendingCause | null>(null);
  const onAction = (cause: RcaCauseView, action: CauseAction) => {
    if (action === 'addChild') return setPending({ kind: 'add', parent: cause });
    if (action !== 'restore') return setPending({ kind: action, cause });
    restore.submit({ id: cause.id }).then(
      () => toast({ title: 'Cause restored' }),
      (error: unknown) => toast({ ...friendlyToastContent(error), variant: 'destructive' }),
    );
  };
  return { pending, setPending, onAction };
}

/**
 * `/master-data/rca/causes` (Configuration › RCA library › Cause library, owner 14 Dec 2026): one card, its filters on the
 * left of the head and Export · Import · Add cause at its right end; the library as a lazily loaded tree table, a search
 * lists matches flat.
 */
export function RcaCausesPage() {
  const { filters, update } = useListFilters();
  const { alsoAllowed, canWrite } = useRcaLibraryAccess();
  const refresh = useRefreshRcaSettings();
  const { pending, setPending, onAction } = useCauseActions();
  const importFile = async (file: File) => {
    const result = await importCauses(file);
    await refresh();
    return result;
  };
  const filterFields = <ListFilterFields label="Causes filters" filters={filters} onChange={update} searchLabel="Search causes" sortLabels={SORTS} testId="rca-causes-band" />;
  const actions = (
    <>
      <ImportExportButtons what="RCA causes" onExport={exportCauses} onImport={canWrite ? importFile : undefined} />
      {canWrite && (
        <Button size="sm" onClick={() => setPending({ kind: 'add', parent: null })}>
          <ActionIcon.add aria-hidden="true" />
          Add cause
        </Button>
      )}
    </>
  );
  const view = { filters, canWrite, onAction };
  return (
    <RcaLibraryPage alsoAllowed={alsoAllowed} readOnly={!canWrite}>
      <Section framed title="Cause library" titleAside={filterFields} actions={actions} attributes={{ 'data-testid': 'rca-causes' }}>
        {filters.q.trim() ? <CauseSearch {...view} /> : <CauseTree {...view} />}
      </Section>
      <CauseDialogs pending={pending} onClose={() => setPending(null)} />
    </RcaLibraryPage>
  );
}
