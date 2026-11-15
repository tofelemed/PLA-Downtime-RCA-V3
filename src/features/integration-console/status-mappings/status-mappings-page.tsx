import { useCallback, useState } from 'react';
import { useStatusMappings } from '@/api/v2/queries/status-mappings';
import type { SourceStatusMappingView } from '@/api/v2/types/status-mappings';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { Button } from '@/components/ui/button';
import { approvalAccess } from '@/features/auth/approval-gate';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useCurrentUserId } from '@/features/auth/use-current-user-id';
import { AddDialog } from '@/features/ux-kit/add-dialog';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { useHighlightTarget } from '@/features/ux-kit/use-highlight-target';
import { useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import { IntegrationCard } from '../components/integration-card';
import { MappingDraftForm } from './mapping-draft-form';
import { SourcePart } from './source-part';
import { sourceTitleOf } from './source-title';
import { groupBySource } from './status-mapping-form';
import { STATUS_RULES_HELP } from './status-rules-help';

/** `null` = closed, `'new'` = a new source, else the source's newest version a new version starts from. */
type Draft = null | 'new' | SourceStatusMappingView;

/** No source has rules yet: the empty state inside the card (page 57 ruling 4). */
function NoSources() {
  return (
    <div className="space-y-1 py-8 text-center" data-testid="mapping-empty">
      <p className="font-medium">No source status rules yet</p>
      <p className="text-sm text-muted-foreground">Without an approved version a source releases nothing.</p>
    </div>
  );
}

/** The draft dialog; closing it with typed values asks first (the shared guard, page 57 ruling 11). */
function DraftDialog({ draft, timezone, onClose }: { draft: Draft; timezone: string; onClose: () => void }) {
  const [dirty, setDirty] = useState(false);
  const { confirmLeave } = useUnsavedChangesGuard(dirty);
  const close = useCallback(async () => {
    if (await confirmLeave()) {
      setDirty(false);
      onClose();
    }
  }, [confirmLeave, onClose]);
  const done = () => {
    setDirty(false);
    onClose();
  };
  const title = draft === null || draft === 'new' ? 'New source' : `New version of ${sourceTitleOf(draft.sourceSystem)}`;
  return (
    <AddDialog open={draft !== null} onOpenChange={(open) => !open && void close()} title={title} wide testId="mapping-draft-dialog">
      {draft !== null && (
        <MappingDraftForm key={draft === 'new' ? 'new' : draft.id} basis={draft === 'new' ? null : draft} timezone={timezone} onDone={done} onCancel={() => void close()} onDirtyChange={setDirty} />
      )}
    </AddDialog>
  );
}

/** Whether a draft in the card waits for a decision this reader may make (UI review 57.6: Approve is then the one primary). */
function useDecidesADraft(versions: readonly SourceStatusMappingView[]): boolean {
  const { canApproveStatusMappings, isSuperAdmin } = useCapabilities();
  const userId = useCurrentUserId();
  return versions.some((version) => version.state === 'draft' && approvalAccess(canApproveStatusMappings, version.createdBy, userId, isSuperAdmin) === 'allowed');
}

function StatusMappingsScreen() {
  const query = useStatusMappings();
  const { timezone } = usePlantTimezone();
  const { canWriteStatusMappings } = useCapabilities();
  const [draft, setDraft] = useState<Draft>(null);
  const announcement = useHighlightTarget();
  const items = query.data?.items ?? [];
  const groups = groupBySource(items);
  const decides = useDecidesADraft(items);
  const newSource = canWriteStatusMappings ? (
    <Button variant={decides ? 'outline' : 'default'} onClick={() => setDraft('new')} data-testid="mapping-new-source">
      New source
    </Button>
  ) : undefined;
  return (
    <Page width="wide">
      <div className="space-y-4" data-testid="status-mappings">
        <PageHeader eyebrow="Integration" title="Source status rules" breadcrumbs={false} />
        <p className="sr-only" role="status" aria-live="polite">
          {announcement}
        </p>
        <DraftDialog draft={draft} timezone={timezone} onClose={() => setDraft(null)} />
        <IntegrationCard title="Sources" help={STATUS_RULES_HELP} actions={newSource}>
          <DataState state={dataStateOf(query)} error={query.error} onRetry={() => void query.refetch()}>
            {groups.length === 0 && <NoSources />}
            {groups.map((group) => (
              <SourcePart key={group.sourceSystem} sourceSystem={group.sourceSystem} versions={group.versions} timezone={timezone} onNewVersion={canWriteStatusMappings ? () => setDraft(group.versions[0]) : null} />
            ))}
          </DataState>
        </IntegrationCard>
      </div>
    </Page>
  );
}

/**
 * Source status rules (SME R13; page 57) at `/connectivity/source-status`: the eyebrow and title, then one card with
 * each source as a titled part — its versions, released and not-released statuses, effective dates, who drafted,
 * approved or retired them, and the version in force. Every rule (roles, separation of duties, overlaps, which version
 * is in force) is the server's.
 */
export function StatusMappingsPage() {
  const tenantId = useV2TenantId();
  if (!tenantId) return <DataState state="no-permission" detail="Choose a plant to see its source status rules." />;
  return <StatusMappingsScreen />;
}
