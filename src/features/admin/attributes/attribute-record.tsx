import { useId, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAttributeDefinition, useDeleteAttribute } from '@/api/v2/queries/administration-config';
import type { AttributeDefinitionView } from '@/api/v2/types/administration';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { Button } from '@/features/ux-kit/controls/button';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { WarnGlyph } from '@/features/ux-kit/warn-glyph';
import { ActionIcon } from '@/lib/icons';
import { useCommandFeedback } from '../shared/use-command-feedback';
import { AttributeEditDialog } from './attribute-edit-dialog';
import { AttributeFactsCards } from './attribute-facts';
import { attributeFormOf, attributesListOf } from './attribute-form-model';
import { AttributeSubPage } from './attribute-layout';
import { AttributeStateBadge } from './attribute-state-badge';
import { READ_ONLY_NOTE, SHARED_NOTE } from './attributes-help';

/** Why the reader may not change the attribute: not a master-data writer, or a shared definition (server's `editable`). */
function blockedReasonOf(view: AttributeDefinitionView, canManageMasterData: boolean): string | null {
  if (!canManageMasterData) return READ_ONLY_NOTE;
  return view.editable ? null : SHARED_NOTE;
}

function DeleteAttribute({ view }: { view: AttributeDefinitionView }) {
  const navigate = useNavigate();
  const remove = useDeleteAttribute();
  const feedback = useCommandFeedback();
  return (
    <ConfirmDialog
      trigger={
        <Button type="button" variant="secondary">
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

/** Delete (grey) and Edit (primary) top right; for a reader who may not change it, Edit closed with the reason on hover. */
function AttributeActions({ view, blocked, onEdit }: { view: AttributeDefinitionView; blocked: string | null; onEdit: () => void }) {
  const reasonId = useId();
  if (blocked) {
    return (
      <>
        <Button type="button" disabled aria-describedby={reasonId} data-testid="attribute-edit">
          <ActionIcon.edit aria-hidden="true" />
          Edit
        </Button>
        <DisabledReason id={reasonId} reason={blocked} />
      </>
    );
  }
  return (
    <>
      <DeleteAttribute view={view} />
      <Button type="button" onClick={onEdit} data-testid="attribute-edit">
        <ActionIcon.edit aria-hidden="true" />
        Edit
      </Button>
    </>
  );
}

/**
 * `/admin/attributes/:attributeId` (owner 14 Dec 2026): "Admin panel › <attribute>" with its state, Delete and Edit top
 * right; the facts as label + value cards (Field · Value · Rules). Edit opens the compact dialog; a shared definition
 * carries one "!" on the Field card.
 */
export function AttributeRecord({ id }: { id: string }) {
  const definition = useAttributeDefinition(id);
  const { canManageMasterData } = useCapabilities();
  const [editing, setEditing] = useState(false);
  const view = definition.data;
  if (!view) {
    return (
      <AttributeSubPage level={null} title="Custom attribute">
        <DataState state={dataStateOf(definition)} error={definition.error} onRetry={() => void definition.refetch()} />
      </AttributeSubPage>
    );
  }
  const blocked = blockedReasonOf(view, canManageMasterData);
  const notice = view.editable ? undefined : <WarnGlyph text={SHARED_NOTE} testId="attribute-shared-notice" />;
  return (
    <AttributeSubPage level={view.entityType} title={view.displayName} titleAside={<AttributeStateBadge active={view.isActive} />} actions={<AttributeActions view={view} blocked={blocked} onEdit={() => setEditing(true)} />}>
      <AttributeFactsCards view={view} values={attributeFormOf(view)} notice={notice} />
      {editing && <AttributeEditDialog key={view.updatedAt} view={view} onClose={() => setEditing(false)} />}
    </AttributeSubPage>
  );
}
