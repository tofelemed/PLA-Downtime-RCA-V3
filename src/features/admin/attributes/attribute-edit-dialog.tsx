import { useState } from 'react';
import { useUpdateAttribute } from '@/api/v2/queries/administration-config';
import type { AttributeDefinitionView } from '@/api/v2/types/administration';
import { Button } from '@/features/ux-kit/controls/button';
import { DialogShell } from '@/features/ux-kit/controls/dialog-shell';
import { hasUnsavedChanges, useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { StatusIcon } from '@/lib/icons';
import { useCommandFeedback } from '../shared/use-command-feedback';
import { AttributeFormParts } from './attribute-fields';
import { attributeFormOf, toAttributeInput, validateAttributeForm, type AttributeFormErrors } from './attribute-form-model';

export interface AttributeEditDialogProps {
  view: AttributeDefinitionView;
  onClose: () => void;
}

/**
 * Edit a custom attribute (owner 14 Dec 2026: a compact dialog): the Field, Value and Rules parts of the form page, the
 * same checks and the same `PATCH` body as before; the level and the internal name stay as created.
 */
export function AttributeEditDialog({ view, onClose }: AttributeEditDialogProps) {
  const update = useUpdateAttribute();
  const feedback = useCommandFeedback();
  const [initial] = useState(() => attributeFormOf(view));
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<AttributeFormErrors>({});
  const busy = update.isPending;
  useUnsavedChangesGuard(hasUnsavedChanges(values, initial, [busy]));
  const save = async () => {
    const found = validateAttributeForm(values, 'edit');
    setErrors(found);
    if (Object.keys(found).length) return;
    try {
      await feedback(() => update.submit({ id: view.id, body: toAttributeInput(values, 'edit') }), 'Attribute saved');
      onClose();
    } catch {
      // the toast names the refusal; the dialog keeps the input
    }
  };
  const footer = (
    <>
      <Button type="button" variant="secondary" onClick={onClose} disabled={busy}>
        Cancel
      </Button>
      <Button type="button" onClick={() => void save()} disabled={busy} aria-busy={busy || undefined}>
        {busy && <StatusIcon.loading aria-hidden="true" className="animate-spin" />}
        Save changes
      </Button>
    </>
  );
  return (
    <DialogShell open onOpenChange={(open) => !open && !busy && onClose()} size="md" title="Edit attribute" subtitle={view.displayName} footer={footer} testId="attribute-edit-dialog">
      <AttributeFormParts values={values} errors={errors} mode="edit" set={(patch) => setValues((current) => ({ ...current, ...patch }))} />
    </DialogShell>
  );
}
