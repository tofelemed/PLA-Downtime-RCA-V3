import { useNavigate } from 'react-router-dom';
import { useOrganization, usePlant, useUpdateOrganization, useUpdatePlant } from '@/api/v2/queries/administration-config';
import type { OrganizationView, PlantDetailView } from '@/api/v2/types/administration';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/features/ux-kit/controls/button';
import { pageNameOf } from '@/features/auth/navigation-items';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Page, PageHeader, Section } from '@/features/ux-kit/page-layout';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { StatusIcon } from '@/lib/icons';
import { PageGate } from '../shared/page-gate';
import { DescriptionField, HierarchyValues, NameField, ReadOnlyCode, TimezoneField } from './hierarchy-fields';
import { PLANTS_PAGE } from './plants-page-path';
import { useHierarchyEditSync, type SavedHierarchyRecord } from './use-hierarchy-edit-sync';
import { useHierarchyEditor, type EditableRecord, type HierarchyEditorOptions } from './use-hierarchy-editor';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

type Kind = 'organization' | 'plant';

/** The menu section of pages 43–55 (C-1). */
const EYEBROW = 'Configuration';

/**
 * Where Cancel and a save return, and the title's parent link: the plant hierarchy when the edit started there
 * (`?from=hierarchy`), Plant settings (`?from=settings`), else Plant setup.
 */
function useBackTarget() {
  const [params] = useLatestSearchParams();
  const from = params.get('from');
  if (from === 'hierarchy') return { to: '/setup/hierarchy', label: 'Plant hierarchy' };
  if (from === 'settings') return { to: '/setup/plant-settings', label: 'Plant settings' };
  return { to: PLANTS_PAGE, label: pageNameOf(PLANTS_PAGE) };
}

/** `/setup/plants/organizations/:id/edit` and `/setup/plants/:id/edit`: name, description and (plants) time zone. */
export function HierarchyEditForm({ kind, id }: { kind: Kind; id: string }) {
  const { canManagePlants } = useCapabilities();
  const allowed = canManagePlants;
  return (
    <PageGate title={kind === 'plant' ? 'Edit plant' : 'Edit organization'} allowed={allowed} deniedText="Only a super administrator or the organization’s administrator can edit this." eyebrow={EYEBROW}>
      {kind === 'plant' ? <PlantEditor id={id} /> : <OrganizationEditor id={id} />}
    </PageGate>
  );
}

interface LoadedProps<T extends EditableRecord> {
  kind: Kind;
  query: { data: T | undefined; isLoading: boolean; isError: boolean; error: unknown; refetch: () => Promise<{ data?: T }> };
  save: (rowVersion: number, body: Parameters<HierarchyEditorOptions['save']>[1]) => Promise<T>;
  toSaved: (view: T) => SavedHierarchyRecord;
}

function Loaded<T extends EditableRecord>({ kind, query, save, toSaved }: LoadedProps<T>) {
  const back = useBackTarget();
  if (!query.data) {
    return (
      <Page>
        <PageHeader parent={back} title={kind === 'plant' ? 'Edit plant' : 'Edit organization'} />
        <DataState state={dataStateOf(query)} error={query.error} onRetry={() => void query.refetch()} back={back} />
      </Page>
    );
  }
  const reload = async () => (await query.refetch()).data;
  return <HierarchyEditor kind={kind} record={query.data} reload={reload} save={save} toSaved={(view) => toSaved(view as T)} />;
}

function OrganizationEditor({ id }: { id: string }) {
  const query = useOrganization(id);
  const update = useUpdateOrganization();
  return (
    <Loaded<OrganizationView>
      kind="organization"
      query={query}
      save={(rowVersion, { name, description }) => update.submit({ id, rowVersion, body: { name, description } })}
      toSaved={(view) => ({ kind: 'organization', view })}
    />
  );
}

function PlantEditor({ id }: { id: string }) {
  const query = usePlant(id);
  const update = useUpdatePlant();
  return (
    <Loaded<PlantDetailView>
      kind="plant"
      query={query}
      save={(rowVersion, body) => update.submit({ id, rowVersion, body })}
      toSaved={(view) => ({ kind: 'plant', view })}
    />
  );
}

function lockReasonOf(plant: boolean, base: EditableRecord): string | null {
  if (!plant || base.timezoneEditable) return null;
  return base.timezoneLockedReason ?? 'Only the organization’s administrator can change the time zone.';
}

/** After a 412: the latest version is loaded, the user's text kept. */
function ConflictAlert({ kind, latest }: { kind: Kind; latest: EditableRecord }) {
  return (
    <Alert data-testid="hierarchy-conflict">
      <AlertTitle>Someone else saved this {kind} while you were editing</AlertTitle>
      <AlertDescription>
        The latest version is loaded (name “{latest.name}”{latest.description ? `, description “${latest.description}”` : ''}). Your changes are kept below; review them and
        save again.
      </AlertDescription>
    </Alert>
  );
}

/** The foot: Cancel (grey) then Save changes (primary), right-aligned. */
function FormButtons({ busy, onCancel }: { busy: boolean; onCancel: () => void }) {
  return (
    <div className="flex justify-end gap-2 border-t border-border-subtle pt-4">
      <Button type="button" variant="secondary" onClick={onCancel} disabled={busy}>Cancel</Button>
      <Button type="submit" disabled={busy} aria-busy={busy || undefined}>
        {busy && <StatusIcon.loading aria-hidden="true" className="animate-spin" />}
        Save changes
      </Button>
    </div>
  );
}

/** The card's one "!" (owner 14 Dec 2026): why this record is read-only, and why the time zone is locked. */
function noticesOf(kind: Kind, readOnly: boolean, zoneLock: string | null): string[] {
  const readOnlyLine = `Only a super administrator or the organization’s administrator can change this ${kind}.`;
  return [...(readOnly ? [readOnlyLine] : []), ...(zoneLock && !readOnly ? [zoneLock] : [])];
}

type Editor = ReturnType<typeof useHierarchyEditor>;

/** Code (read-only, why on hover), name, time zone (plants; locked with the reason on hover) and description. */
function EditFields({ editor, plant, zoneLock }: { editor: Editor; plant: boolean; zoneLock: string | null }) {
  const field = { values: editor.values, errors: editor.errors, set: editor.set, disabled: editor.busy };
  return (
    <>
      <ReadOnlyCode code={editor.values.code} />
      <NameField {...field} />
      {plant && <TimezoneField {...field} lockedReason={zoneLock} />}
      <DescriptionField {...field} />
    </>
  );
}

interface EditorProps {
  kind: Kind;
  record: EditableRecord;
  reload: () => Promise<EditableRecord | undefined>;
  save: HierarchyEditorOptions['save'];
  toSaved: (view: EditableRecord) => SavedHierarchyRecord;
}

function HierarchyEditor({ kind, record, reload, save, toSaved }: EditorProps) {
  const plant = kind === 'plant';
  const back = useBackTarget();
  const navigate = useNavigate();
  const sync = useHierarchyEditSync();
  const editor = useHierarchyEditor({
    record,
    reload,
    save,
    successText: plant ? 'Plant saved' : 'Organization saved',
    onSaved: async (saved) => {
      if (saved) await sync(toSaved(saved));
      navigate(back.to);
    },
  });
  const { base } = editor;
  const zoneLock = lockReasonOf(plant, base);
  const notices = noticesOf(kind, editor.readOnly, zoneLock);
  return (
    <Page>
      <PageHeader parent={back} title={`Edit ${base.name}`} titleAside={<StatusBadge tone="neutral">{plant ? 'Plant' : 'Organization'}</StatusBadge>} />
      {editor.conflict && <ConflictAlert kind={kind} latest={base} />}
      <Section framed title="Details" titleAside={notices.length > 0 ? <WarnGlyph text={notices} testId="hierarchy-edit-notice" /> : undefined}>
        <form onSubmit={editor.submit} className="flex flex-col gap-4" noValidate>
          {editor.readOnly ? <HierarchyValues values={editor.values} plant={plant} /> : <EditFields editor={editor} plant={plant} zoneLock={zoneLock} />}
          {!editor.readOnly && <FormButtons busy={editor.busy} onCancel={() => navigate(back.to)} />}
        </form>
      </Section>
    </Page>
  );
}
