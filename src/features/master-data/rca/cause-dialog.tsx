import type { FormEvent } from 'react';
import { Button } from '@/features/ux-kit/controls/button';
import { DialogShell } from '@/features/ux-kit/controls/dialog-shell';
import { CAUSE_CATEGORY_LABELS } from '@/features/ux-kit/labels';
import { nameWithFollowingCode, needsTypedCode, TYPE_CODE_HINT } from '@/features/ux-kit/format/gateway-code';
import type { CauseCategory, RcaCauseView } from '../api/master-data-types';
import { RCA_CAUSES } from '../api/record-resource';
import { useRecordEditor } from '../hooks/use-record-editor';
import { requiredText, textOrNull } from '../model/field-errors';
import { ChoiceSelectField, STEP_CLASS, TextAreaField, TextInputField } from '../plant-equipment/form-fields';

const CATEGORY_OPTIONS = Object.entries(CAUSE_CATEGORY_LABELS).map(([value, label]) => ({ value, label }));
const FORM_ID = 'cause-form';

interface CauseDraft {
  code: string;
  name: string;
  category: CauseCategory;
  description: string;
}

interface CauseBody {
  code: string;
  name: string;
  category: CauseCategory;
  description: string | null;
  parentId?: string;
}

export interface CauseDialogProps {
  /** the cause to edit, or null to add one */
  cause: RcaCauseView | null;
  /** parent of a new cause (null = top level) */
  parent: RcaCauseView | null;
  onClose: () => void;
}

const draftOf = (cause: RcaCauseView | null): CauseDraft => ({
  code: cause?.code ?? '',
  name: cause?.name ?? '',
  category: cause?.category ?? 'Equipment',
  description: cause?.description ?? '',
});

/** The code's rule on hover: proposed from a new cause's name, unique in the cause library. */
function codeHint(cause: RcaCauseView | null, draft: CauseDraft): string {
  if (cause) return 'Unique in the cause library.';
  return needsTypedCode(draft) ? TYPE_CODE_HINT : 'Proposed from the name; you can change it. Unique in the cause library.';
}

const titleOf = (cause: RcaCauseView | null, parent: RcaCauseView | null) => (cause ? `Edit ${cause.name}` : parent ? `Add a sub-cause to ${parent.name}` : 'Add cause');

/** Add or edit one cause of the library (owner 14 Dec 2026, the shared dialog); duplicate codes are refused on the field. */
export function CauseDialog({ cause, parent, onClose }: CauseDialogProps) {
  const bodyOf = (draft: CauseDraft): CauseBody => ({
    code: draft.code.trim(),
    name: draft.name.trim(),
    category: draft.category,
    description: textOrNull(draft.description),
    ...(parent ? { parentId: parent.id } : {}),
  });
  const editor = useRecordEditor<CauseDraft, RcaCauseView, CauseBody, CauseBody>({
    source: RCA_CAUSES,
    record: cause,
    initial: draftOf(cause),
    validate: (draft) => ({ code: requiredText(draft.code, 'Code'), name: requiredText(draft.name, 'Name') }),
    toCreate: bodyOf,
    toChange: (draft) => bodyOf(draft),
    kind: 'Cause',
  });
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (await editor.save()) onClose();
  };
  const { draft, errors, patch } = editor;
  const footer = (
    <>
      <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
      <Button type="submit" form={FORM_ID} disabled={editor.saving}>{cause ? 'Save changes' : 'Create'}</Button>
    </>
  );
  return (
    <DialogShell open onOpenChange={(open) => !open && onClose()} title={titleOf(cause, parent)} footer={footer} testId="cause-dialog">
      <form id={FORM_ID} onSubmit={(event) => void submit(event)} className={STEP_CLASS} noValidate>
        {editor.alert}
        <TextInputField id="cause-name" label="Name" value={draft.name} onChange={(name) => patch(cause ? { name } : nameWithFollowingCode(draft, name))} error={errors.name} required widthClass="w-80" />
        <TextInputField id="cause-code" label="Code" value={draft.code} onChange={(code) => patch({ code })} error={errors.code} hint={codeHint(cause, draft)} required widthClass="w-64" mono />
        <ChoiceSelectField id="cause-category" label="Category" value={draft.category} onChange={(category) => patch({ category: category as CauseCategory })} options={CATEGORY_OPTIONS} />
        <TextAreaField id="cause-description" label="Description" value={draft.description} onChange={(description) => patch({ description })} />
      </form>
    </DialogShell>
  );
}
