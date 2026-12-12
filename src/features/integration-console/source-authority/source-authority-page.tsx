import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSourceAuthorityInForce, useSourceAuthorityVersions } from '@/api/v2/queries/source-authority';
import { useUnits } from '@/api/v2/queries/units';
import { flattenPages } from '@/api/v2/queries/use-v2-list';
import { useV2TenantId } from '@/api/v2/queries/use-v2-tenant';
import { Button } from '@/features/ux-kit/controls/button';
import { approvalAccess } from '@/features/auth/approval-gate';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useCurrentUserId } from '@/features/auth/use-current-user-id';
import { UnitBand } from '@/features/ux-kit/band/unit-band';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { EditorSheet } from '@/features/ux-kit/editor-sheet';
import { ExitGlyph } from '@/features/ux-kit/exit-glyph';
import { Page, PageHeader } from '@/features/ux-kit/page-layout';
import { useHighlightTarget } from '@/features/ux-kit/use-highlight-target';
import { useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { usePlantTimezone } from '@/features/ux-kit/use-plant-timezone';
import { FLAT_EXIT } from '../components/band-links';
import { IntegrationCard } from '../components/integration-card';
import { CONSOLE_PATH } from '../paths';
import { AppliesToLine } from './applies-to-line';
import { DeclaredUnitNote } from './declared-unit-note';
import { HierarchyEditor } from './hierarchy-editor';
import { sourcePriorityHelp } from './source-priority-help';
import { VersionCard } from './version-card';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

interface Unit {
  id: string;
  name: string;
}

function useChosenUnit() {
  const units = useUnits();
  const unitOptions = flattenPages(units.data?.pages).map((unit) => ({ value: unit.id, label: unit.name }));
  const [params, setParams] = useLatestSearchParams();
  const setUnitId = (id: string) =>
    setParams((current) => {
      const next = new URLSearchParams(current);
      next.set('unitId', id);
      return next;
    });
  const chosen = params.get('unitId') || unitOptions[0]?.value || '';
  const name = unitOptions.find((option) => option.value === chosen)?.label ?? 'this unit';
  return { units, unitOptions, chosen, name, setUnitId };
}

/** The version blocks, newest first; a plant-wide version in force that the unit overrides says so (ruling 8). */
function VersionList({ unit, timezone }: { unit: Unit; timezone: string }) {
  const versions = useSourceAuthorityVersions(unit.id);
  const applies = useSourceAuthorityInForce(unit.id);
  const items = versions.data?.items ?? [];
  const basisOf = (id: string | null) => {
    const basis = items.find((item) => item.id === id);
    return basis ? { version: basis.version, unitId: basis.unitId } : undefined;
  };
  const ownApplies = Boolean(applies.data?.unitId);
  return (
    <DataState state={dataStateOf(versions)} error={versions.error} onRetry={() => void versions.refetch()}>
      {items.length === 0 && (
        <div className="space-y-1 py-6 text-center" data-testid="authority-empty">
          <p className="font-medium">No version yet</p>
          <p className="text-sm text-muted-foreground">The plant default applies.</p>
        </div>
      )}
      <div className="space-y-3" data-testid="authority-versions">
        {items.map((version) => (
          <VersionCard key={version.id} version={version} timezone={timezone} basedOn={basisOf(version.basedOnId)} notUsedFor={!version.unitId && version.inForce && ownApplies ? unit.name : undefined} />
        ))}
      </div>
      {versions.data?.nextCursor && <p className="text-sm text-muted-foreground" data-testid="authority-truncated">The 100 newest versions are listed.</p>}
    </DataState>
  );
}

/** The draft sheet; every way of closing it with typed values asks first, and so does leaving the page (ruling 12). */
function DraftSheet({ open, unitId, onClose }: { open: boolean; unitId: string; onClose: () => void }) {
  const [dirty, setDirty] = useState(false);
  const { confirmLeave } = useUnsavedChangesGuard(dirty);
  const finish = useCallback(() => {
    setDirty(false);
    onClose();
  }, [onClose]);
  const cancel = async () => {
    if (await confirmLeave()) finish();
  };
  return (
    <EditorSheet open={open} onOpenChange={(next) => !next && finish()} confirmClose={confirmLeave} title="New source priority version" description="Saved as a draft; it applies once production accounting approves it.">
      {unitId && <HierarchyEditor key={unitId} unitId={unitId} onDone={finish} onCancel={() => void cancel()} onDirtyChange={setDirty} />}
    </EditorSheet>
  );
}

/** Whether a draft of the unit waits for a decision this reader may make (UI review 57.6: Approve is then the one primary). */
function useDecidesADraft(unitId: string): boolean {
  const versions = useSourceAuthorityVersions(unitId || null);
  const { canApproveSourceAuthority, isSuperAdmin } = useCapabilities();
  const userId = useCurrentUserId();
  return (versions.data?.items ?? []).some((version) => version.state === 'proposed' && approvalAccess(canApproveSourceAuthority, version.createdBy, userId, isSuperAdmin) === 'allowed');
}

function SourceAuthorityScreen() {
  const { units, unitOptions, chosen, name, setUnitId } = useChosenUnit();
  const [drafting, setDrafting] = useState(false);
  const { timezone } = usePlantTimezone();
  const { canWriteSourceAuthority, isSuperAdmin } = useCapabilities();
  const announcement = useHighlightTarget();
  const decides = useDecidesADraft(chosen);
  const newVersion = canWriteSourceAuthority && chosen ? (
    <Button variant={decides ? 'outline' : 'default'} onClick={() => setDrafting(true)} data-testid="authority-new">
      New version
    </Button>
  ) : undefined;
  const exit = isSuperAdmin ? (
    <Link to={CONSOLE_PATH} className={FLAT_EXIT} data-testid="authority-connectivity">
      Connectivity
      <ExitGlyph />
    </Link>
  ) : undefined;
  return (
    <Page width="wide">
      <div className="space-y-4" data-testid="source-authority">
        <PageHeader eyebrow="Integration" title="Source priority" breadcrumbs={false} />
        <p className="sr-only" role="status" aria-live="polite">
          {announcement}
        </p>
        <UnitBand label="Source priority scope" testId="authority-unit" units={unitOptions} unitId={chosen} end={exit} onSelect={setUnitId} />
        {chosen && <DeclaredUnitNote unitId={chosen} />}
        <DraftSheet open={drafting && Boolean(chosen)} unitId={chosen} onClose={() => setDrafting(false)} />
        {chosen ? (
          <IntegrationCard title="Versions" help={sourcePriorityHelp(isSuperAdmin)} actions={newVersion}>
            <AppliesToLine unitId={chosen} unitName={name} timezone={timezone} />
            <VersionList unit={{ id: chosen, name }} timezone={timezone} />
          </IntegrationCard>
        ) : (
          <DataState state={dataStateOf(units)} error={units.error} />
        )}
      </div>
    </Page>
  );
}

/**
 * Source priority (D05 / SME E7; page 58) at `/connectivity/source-authority`: the eyebrow and title, the unit band, the
 * declared note, then one card "Versions" opening with what applies to the unit and listing its own and the plant-wide
 * versions, with a side sheet for new drafts (owner, 15 Oct 2026: maker-checker). Every rule — roles, separation of
 * duties, stale drafts, which version is in force — is the server's.
 */
export function SourceAuthorityPage() {
  const tenantId = useV2TenantId();
  if (!tenantId) return <DataState state="no-permission" detail="Choose a plant to see its source priority." />;
  return <SourceAuthorityScreen />;
}
