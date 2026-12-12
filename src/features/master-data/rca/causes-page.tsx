import { useState } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { ListPager } from '@/features/ux-kit/data-table';
import { DataState } from '@/features/ux-kit/data-state';
import { friendlyToastContent } from '@/features/ux-kit/errors';
import { Section } from '@/features/ux-kit/page-layout';
import { useToast } from '@/hooks/use-toast';
import { ActionIcon } from '@/lib/icons';
import type { RcaCauseView } from '../api/master-data-types';
import { RCA_CAUSES } from '../api/record-resource';
import { useRecordLifecycle } from '../api/use-record-commands';
import { useRecordPage } from '../api/use-record-queries';
import { ImportExportButtons } from '../components/import-export-buttons';
import { ListBand } from '../components/list-band';
import { MasterDataLayout } from '../components/master-data-layout';
import { listQueryOf, useListFilters, type ListFilters } from '../hooks/use-list-filters';
import { useRefreshRcaSettings } from '../hooks/use-refresh-rca-settings';
import type { CauseAction } from './cause-actions';
import { CauseDialogs, type PendingCause } from './cause-dialogs';
import { CauseNode } from './cause-node';
import { CauseSearch } from './cause-search';
import { libraryEmptyOf } from './library-empty';
import { causesHelp } from './rca-library-help';
import { exportCauses, importCauses } from './rca-transfer';
import { useRcaLibraryAccess } from './use-rca-library-access';

const SORTS = { code: 'Code (A–Z)', name: 'Name (A–Z)' } as const;

interface ViewProps {
  filters: ListFilters;
  canWrite: boolean;
  onAction: (cause: RcaCauseView, action: CauseAction) => void;
}

/** Top-level causes, 20 per page; each opens to its sub-causes. */
function CauseTree({ filters, canWrite, onAction }: ViewProps) {
  const roots = useRecordPage<RcaCauseView>(RCA_CAUSES, { ...listQueryOf(filters), rootsOnly: true });
  if (roots.status.isLoading) return <DataState state="loading" />;
  if (roots.status.isError) return <DataState state="error" error={roots.status.error} onRetry={roots.status.onRetry} />;
  if (roots.rows.length === 0) return <DataState state="empty" detail={libraryEmptyOf('cause', filters).text} />;
  return (
    <>
      <ul aria-label="Cause library" className="rounded-md border p-2">
        {roots.rows.map((cause) => (
          <CauseNode key={cause.id} cause={cause} depth={0} status={filters.status} canWrite={canWrite} onAction={onAction} />
        ))}
      </ul>
      <ListPager pager={roots.pager} label="Cause library pages" />
    </>
  );
}

/** `/master-data/rca/causes`: the RCA cause library as a lazily loaded tree; search lists matches flat. */
export function RcaCausesPage() {
  const { filters, update } = useListFilters();
  const { alsoAllowed, canWrite } = useRcaLibraryAccess();
  const refresh = useRefreshRcaSettings();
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
  const importFile = async (file: File) => {
    const result = await importCauses(file);
    await refresh();
    return result;
  };
  const actions = (
    <>
      <ImportExportButtons what="RCA causes" onExport={exportCauses} onImport={canWrite ? importFile : undefined} />
      {canWrite && (
        <Button onClick={() => setPending({ kind: 'add', parent: null })}>
          <ActionIcon.add aria-hidden="true" className="mr-2 h-4 w-4" />
          Add cause
        </Button>
      )}
    </>
  );
  const view = { filters, canWrite, onAction };
  return (
    <MasterDataLayout title="Cause library" eyebrow="Configuration" alsoAllowed={alsoAllowed}>
      <ListBand label="Causes scope" filters={filters} onChange={update} searchLabel="Search causes" sortLabels={SORTS} testId="rca-causes-band" />
      <Section framed title="Causes" help={causesHelp()} actions={actions} attributes={{ 'data-testid': 'rca-causes' }}>
        {filters.q.trim() ? <CauseSearch {...view} /> : <CauseTree {...view} />}
      </Section>
      <CauseDialogs pending={pending} onClose={() => setPending(null)} />
    </MasterDataLayout>
  );
}
