import { useState, type FormEvent, type ReactNode } from 'react';
import { hasUnsavedChanges, useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { useNavigate, useParams } from 'react-router-dom';
import { useAttributeDefinition, useCreateAttribute, useDeleteAttribute, useUpdateAttribute } from '@/api/v2/queries/administration-config';
import { ATTRIBUTE_ENTITY_TYPES, type AttributeDefinitionView, type AttributeEntityType } from '@/api/v2/types/administration';
import { Button } from '@/features/ux-kit/controls/button';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { Page, PageHeader, Section } from '@/features/ux-kit/page-layout';
import { ActionIcon, StatusIcon } from '@/lib/icons';
import { PageGate } from '../shared/page-gate';
import { useCommandFeedback } from '../shared/use-command-feedback';
import { AttributeBand } from './attribute-band';
import { AttributeFormParts } from './attribute-fields';
import { AttributeReadOnly } from './attribute-read-only';
import { attributeFormOf, attributesListOf, type AttributeFormValues, emptyAttributeForm, toAttributeInput, validateAttributeForm } from './attribute-form-model';
import { attributeHelp } from './attributes-help';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';

const EYEBROW = 'Administration';

/** `/admin/attributes/new?level=Unit` and `/admin/attributes/:attributeId` (page 62 ruling 14). */
export function AttributeFormPage() {
  const { canReachAdminPanel } = useCapabilities();
  const { attributeId } = useParams();
  return (
    <PageGate title="Custom attribute" allowed={canReachAdminPanel} deniedText="Your roles in this plant do not include Custom attribute." eyebrow={EYEBROW}>
      {attributeId ? <EditAttribute id={attributeId} /> : <NewAttribute />}
    </PageGate>
  );
}

function NewAttribute() {
  const [params] = useLatestSearchParams();
  const level = params.get('level');
  const entityType: AttributeEntityType = (ATTRIBUTE_ENTITY_TYPES as readonly string[]).includes(level ?? '') ? (level as AttributeEntityType) : 'Unit';
  const create = useCreateAttribute();
  return <AttributeEditor mode="create" initial={emptyAttributeForm(entityType)} save={(values) => create.submit(toAttributeInput(values, 'create'))} />;
}

function EditAttribute({ id }: { id: string }) {
  const definition = useAttributeDefinition(id);
  const update = useUpdateAttribute();
  if (!definition.data) {
    return (
      <Page>
        <PageHeader eyebrow={EYEBROW} title="Custom attribute" breadcrumbs={false} />
        <DataState state={dataStateOf(definition)} error={definition.error} onRetry={() => void definition.refetch()} />
      </Page>
    );
  }
  const view = definition.data;
  return <AttributeEditor key={view.updatedAt} mode="edit" view={view} initial={attributeFormOf(view)} save={(values) => update.submit({ id, body: toAttributeInput(values, 'edit') })} />;
}

interface EditorProps {
  mode: 'create' | 'edit';
  view?: AttributeDefinitionView;
  initial: AttributeFormValues;
  save: (values: AttributeFormValues) => Promise<unknown>;
}

/** Validation, the busy state and the return to the list at the level. */
function useAttributeSubmit({ mode, initial, save }: Omit<EditorProps, 'view'>) {
  const navigate = useNavigate();
  const feedback = useCommandFeedback();
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<ReturnType<typeof validateAttributeForm>>({});
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<AttributeFormValues>) => setValues((current) => ({ ...current, ...patch }));
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const found = validateAttributeForm(values, mode);
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await feedback(() => save(values), mode === 'create' ? 'Attribute created' : 'Attribute saved');
      navigate(attributesListOf(values.entityType));
    } catch {
      setBusy(false);
    }
  };
  return { values, errors, busy, set, submit };
}

/** Who may change the attribute: master-data writers, and a shared definition only by a super administrator (server's `editable`). */
function editRights(view: AttributeDefinitionView | undefined, canManageMasterData: boolean) {
  const editable = canManageMasterData && (view === undefined || view.editable);
  return { readOnly: !editable, mayDelete: editable && view !== undefined };
}

function AttributeEditor({ mode, view, initial, save }: EditorProps) {
  const navigate = useNavigate();
  const { canManageMasterData } = useCapabilities();
  const form = useAttributeSubmit({ mode, initial, save });
  const { readOnly, mayDelete } = editRights(view, canManageMasterData);
  useUnsavedChangesGuard(hasUnsavedChanges(form.values, initial, [readOnly, form.busy]));
  return (
    <Page>
      <PageHeader eyebrow={EYEBROW} title={view ? view.displayName : 'Add custom attribute'} breadcrumbs={false} />
      {view && <AttributeBand view={view} />}
      <Section framed title="Field" help={attributeHelp()}>
        {readOnly ? (
          <AttributeReadOnly values={form.values} />
        ) : (
          <form onSubmit={(event) => void form.submit(event)} noValidate className="space-y-4">
            <AttributeFormParts values={form.values} errors={form.errors} mode={mode} set={form.set} />
            <FormFoot busy={form.busy} submitLabel={mode === 'create' ? 'Create attribute' : 'Save changes'} onCancel={() => navigate(attributesListOf(initial.entityType))} remove={mayDelete && view ? <DeleteAttribute view={view} /> : null} />
          </form>
        )}
      </Section>
    </Page>
  );
}

/** Create / Save (primary) and Cancel at the start, Delete apart at the form's end (page 28, ruling 14). */
function FormFoot({ busy, submitLabel, onCancel, remove }: { busy: boolean; submitLabel: string; onCancel: () => void; remove: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
      <div className="flex gap-2">
        <Button type="submit" disabled={busy} aria-busy={busy || undefined}>
          {busy && <StatusIcon.loading aria-hidden="true" className="animate-spin" />}
          {submitLabel}
        </Button>
        <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
      </div>
      {remove}
    </div>
  );
}

function DeleteAttribute({ view }: { view: AttributeDefinitionView }) {
  const navigate = useNavigate();
  const remove = useDeleteAttribute();
  const feedback = useCommandFeedback();
  return (
    <ConfirmDialog
      trigger={
        <Button type="button" variant="destructive">
          <ActionIcon.delete aria-hidden="true" />
          Delete attribute
        </Button>
      }
      title={`Delete ${view.displayName}?`}
      description="Every value entered for this attribute is deleted too. This cannot be undone; switch it off (not in use) to keep the values."
      confirmLabel="Delete attribute"
      destructive
      onConfirm={async () => {
        await feedback(() => remove.submit(view.id), 'Attribute deleted');
        navigate(attributesListOf(view.entityType));
      }}
    />
  );
}
