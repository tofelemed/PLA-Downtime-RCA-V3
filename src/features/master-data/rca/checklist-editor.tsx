import type { FormEvent } from 'react';
import { Section } from '@/features/ux-kit/page-layout';
import type { VerificationChecklistView } from '../api/master-data-types';
import { VERIFICATION_CHECKLISTS } from '../api/record-resource';
import { mayLeave } from '../hooks/may-leave';
import type { RecordListLink } from '../hooks/record-save-result';
import { useRecordEditor } from '../hooks/use-record-editor';
import { EditFormButtons } from '../plant-equipment/edit-form-buttons';
import { EDIT_FIELDS_CLASS } from '../plant-equipment/form-fields';
import { ChecklistDescriptionField, ChecklistNameFields } from './checklist-fields';
import { checklistBodyOf, checklistDraftOf, validateChecklist, type ChecklistBody, type ChecklistDraft } from './checklist-form-model';
import { ChecklistItemsEditor } from './checklist-items-editor';

export interface ChecklistEditorProps {
  checklist: VerificationChecklistView;
  back: RecordListLink;
  /** the saved or cancelled edit: the facts again */
  onDone: () => void;
}

/**
 * Edit of an active checklist (owner 14 Dec 2026): one form in two framed cards, Details and Items, one foot with Cancel
 * and Save changes. The body is today's, without a color (Ask 54.3).
 */
export function ChecklistEditor({ checklist, back, onDone }: ChecklistEditorProps) {
  const editor = useRecordEditor<ChecklistDraft, VerificationChecklistView, ChecklistBody, ChecklistBody>({
    source: VERIFICATION_CHECKLISTS,
    record: checklist,
    initial: checklistDraftOf(checklist),
    validate: validateChecklist,
    toCreate: checklistBodyOf,
    toChange: checklistBodyOf,
    kind: 'Checklist',
    detailPath: (id) => `/master-data/rca/checklists/${id}`,
    list: back,
  });
  const { draft, errors, patch } = editor;
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (await editor.save()) onDone();
  };
  const cancel = async () => {
    if (await mayLeave(editor.dirty)) onDone();
  };
  const fields = { draft, errors, onChange: patch };
  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-4" noValidate aria-label="Edit checklist">
      {editor.alert}
      <Section framed title="Details" attributes={{ 'data-testid': 'checklist-details-card' }}>
        <div className={EDIT_FIELDS_CLASS}>
          <ChecklistNameFields {...fields} isNew={false} />
        </div>
        <ChecklistDescriptionField {...fields} />
      </Section>
      <Section framed title="Items" attributes={{ 'data-testid': 'checklist-items-card' }}>
        <ChecklistItemsEditor items={draft.items} onChange={(items) => patch({ items })} disabled={false} />
      </Section>
      <EditFormButtons saving={editor.saving} dirty={editor.dirty} onCancel={() => void cancel()} reasonId="checklist-form-reason" />
      {editor.dialog}
    </form>
  );
}
