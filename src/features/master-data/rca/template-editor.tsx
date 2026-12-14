import type { FormEvent } from 'react';
import { Section } from '@/features/ux-kit/page-layout';
import type { RcaTemplateView } from '../api/master-data-types';
import { RCA_TEMPLATES } from '../api/record-resource';
import { mayLeave } from '../hooks/may-leave';
import type { RecordListLink } from '../hooks/record-save-result';
import { useRecordEditor } from '../hooks/use-record-editor';
import { EditFormButtons } from '../plant-equipment/edit-form-buttons';
import { EDIT_FIELDS_CLASS } from '../plant-equipment/form-fields';
import { ChecklistPicker } from './checklist-picker';
import { LogicTreeEditor } from './logic-tree-editor';
import { TemplateDescriptionField, TemplateNameFields } from './template-fields';
import { templateBodyOf, templateChangeOf, templateDraftOf, validateTemplate, type TemplateBody, type TemplateDraft } from './template-form-model';

export interface TemplateEditorProps {
  template: RcaTemplateView;
  back: RecordListLink;
  /** the saved or cancelled edit: the facts again */
  onDone: () => void;
}

/**
 * Edit of an active template (owner 14 Dec 2026): one form in two framed cards, Details (name, category, description and
 * checklists) and Logic tree, one foot with Cancel and Save changes. The PATCH is today's (`templateChangeOf`); a refusal
 * is the red alert on top with the refused fields marked.
 */
export function TemplateEditor({ template, back, onDone }: TemplateEditorProps) {
  const editor = useRecordEditor<TemplateDraft, RcaTemplateView, TemplateBody, Partial<TemplateBody>>({
    source: RCA_TEMPLATES,
    record: template,
    initial: templateDraftOf(template),
    validate: validateTemplate,
    toCreate: templateBodyOf,
    toChange: templateChangeOf,
    kind: 'RCA template',
    detailPath: (id) => `/master-data/rca/templates/${id}`,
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
    <form onSubmit={(event) => void submit(event)} className="space-y-4" noValidate aria-label="Edit RCA template">
      {editor.alert}
      <Section framed title="Details" attributes={{ 'data-testid': 'template-details-card' }}>
        <div className={EDIT_FIELDS_CLASS}>
          <TemplateNameFields {...fields} />
        </div>
        <TemplateDescriptionField {...fields} />
        <ChecklistPicker value={draft.checklistIds} onChange={(checklistIds) => patch({ checklistIds })} disabled={false} />
        {errors.checklistIds && <p className="text-sm text-destructive">{errors.checklistIds}</p>}
      </Section>
      <Section framed title="Logic tree" attributes={{ 'data-testid': 'template-tree-card' }}>
        <LogicTreeEditor tree={draft.logicTree} onChange={(logicTree) => patch({ logicTree })} editable />
        {errors.logicTree && <p className="text-sm text-destructive">{errors.logicTree}</p>}
      </Section>
      <EditFormButtons saving={editor.saving} dirty={editor.dirty} onCancel={() => void cancel()} reasonId="template-form-reason" />
      {editor.dialog}
    </form>
  );
}
