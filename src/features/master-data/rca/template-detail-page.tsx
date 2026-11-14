import type { FormEvent, ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { DataState } from '@/features/ux-kit/data-state';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { Section } from '@/features/ux-kit/page-layout';
import type { RcaTemplateView } from '../api/master-data-types';
import { RCA_TEMPLATES } from '../api/record-resource';
import { useRecordDetail } from '../api/use-record-queries';
import { FormActions } from '../components/form-actions';
import { LifecycleActions } from '../components/lifecycle-actions';
import { MasterDataLayout } from '../components/master-data-layout';
import { RecordStatusBadge } from '../components/record-status-badge';
import { TextField } from '../components/text-field';
import { useRecordBack } from '../hooks/use-record-back';
import { useRecordEditor } from '../hooks/use-record-editor';
import { ChecklistPicker } from './checklist-picker';
import { LogicTreeEditor } from './logic-tree-editor';
import { TemplateFacts } from './template-facts';
import { RcaRecordBand } from './rca-record-band';
import { logicTreeHelp, templateDetailsHelp } from './rca-library-help';
import { useRcaLibraryAccess } from './use-rca-library-access';
import { templateBodyOf, templateChangeOf, templateDraftOf, validateTemplate, type TemplateBody, type TemplateDraft } from './template-form-model';

const BACK = { to: '/master-data/rca/templates', label: 'RCA templates' };
const TITLE = 'RCA template';
const templatePath = (id: string) => `/master-data/rca/templates/${id}`;

interface TemplateEditorProps {
  template: RcaTemplateView | null;
  canWrite: boolean;
  /** the Details card's head: the status badge and Retire / Restore */
  detailsHead?: ReactNode;
}

/** The template's band (W18); a new template has none. */
function TemplateBand({ template, dirty }: { template: RcaTemplateView | null; dirty: boolean }) {
  if (!template) return null;
  return <RcaRecordBand source={RCA_TEMPLATES} label="Template" current={template} pathOf={templatePath} dirty={dirty} />;
}

/** The band (W18, not on a new template), then one form in two framed cards, Details and Logic tree, with one foot (page 54 rulings 12–16). */
function TemplateEditor({ template, canWrite, detailsHead }: TemplateEditorProps) {
  const back = useRecordBack(BACK, []);
  const readOnly = !canWrite || template?.isActive === false;
  const editor = useRecordEditor<TemplateDraft, RcaTemplateView, TemplateBody, Partial<TemplateBody>>({
    source: RCA_TEMPLATES,
    record: template,
    initial: templateDraftOf(template),
    validate: validateTemplate,
    toCreate: templateBodyOf,
    toChange: templateChangeOf,
    kind: 'RCA template',
    detailPath: templatePath,
    list: BACK,
  });
  const { draft, errors, patch } = editor;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void editor.save();
  };
  return (
    <>
      <TemplateBand template={template} dirty={editor.dirty} />
      <form onSubmit={submit} className="space-y-6" noValidate aria-label={template ? 'Edit RCA template' : 'Create RCA template'}>
        {editor.alert}
        <Section framed title="Details" help={templateDetailsHelp()} actions={detailsHead}>
          {template && !template.isActive && <p className="text-sm text-muted-foreground">Retired templates cannot be changed; restore it to change it.</p>}
          {readOnly && template ? <TemplateFacts template={template} /> : <TemplateFields editor={editor} />}
        </Section>
        <Section framed title="Logic tree" help={logicTreeHelp()}>
          <LogicTreeEditor tree={draft.logicTree} onChange={(logicTree) => patch({ logicTree })} editable={!readOnly} />
          {errors.logicTree && <p className="text-sm text-destructive">{errors.logicTree}</p>}
        </Section>
        {!readOnly && <FormActions isNew={template === null} saving={editor.saving} dirty={editor.dirty} cancelTo={back.to} />}
        {editor.dialog}
      </form>
    </>
  );
}

type TemplateEditorState = ReturnType<typeof useRecordEditor<TemplateDraft, RcaTemplateView, TemplateBody, Partial<TemplateBody>>>;

/** The editable details of a template (writers, active or new templates). */
function TemplateFields({ editor }: { editor: TemplateEditorState }) {
  const { draft, errors, patch } = editor;
  return (
    <>
      <div className="grid max-w-2xl gap-4 sm:grid-cols-2">
        <TextField id="name" label="Name" value={draft.name} onChange={(name) => patch({ name })} error={errors.name} required />
        <TextField id="category" label="Category" value={draft.category} onChange={(category) => patch({ category })} error={errors.category} hint="e.g. Equipment failure" required />
      </div>
      <div className="max-w-2xl">
        <TextField id="description" label="Description" value={draft.description} onChange={(description) => patch({ description })} multiline />
      </div>
      <ChecklistPicker value={draft.checklistIds} onChange={(checklistIds) => patch({ checklistIds })} disabled={false} />
    </>
  );
}

/**
 * `/master-data/rca/templates/new` and `/master-data/rca/templates/:templateId` (page 54): the eyebrow and the title, no
 * back link (the tab row and Cancel lead back); RCA writers open it, master-data writers change it (Ask 54.1).
 */
export function RcaTemplateDetailPage() {
  const { templateId } = useParams<{ templateId: string }>();
  const { alsoAllowed, canWrite } = useRcaLibraryAccess();
  const query = useRecordDetail<RcaTemplateView>(RCA_TEMPLATES, templateId ?? null);
  const template = query.data ?? null;
  if (!templateId) {
    return (
      <MasterDataLayout title="New RCA template" eyebrow="Configuration" alsoAllowed={alsoAllowed}>
        <TemplateEditor template={null} canWrite={canWrite} />
      </MasterDataLayout>
    );
  }
  if (!template) {
    return (
      <MasterDataLayout title={TITLE} eyebrow="Configuration" alsoAllowed={alsoAllowed}>
        {query.isError ? <FriendlyErrorAlert error={query.error} onRetry={() => void query.refetch()} /> : <DataState state="loading" />}
      </MasterDataLayout>
    );
  }
  const lifecycle = canWrite ? (
    <LifecycleActions
      source={RCA_TEMPLATES}
      id={template.id}
      retired={!template.isActive}
      kind="template"
      name={template.name}
      retireNote="Investigations that used it keep it; new investigations can no longer start from it."
    />
  ) : undefined;
  const head = (
    <>
      <RecordStatusBadge retired={!template.isActive} />
      {lifecycle}
    </>
  );
  return (
    <MasterDataLayout title={TITLE} eyebrow="Configuration" alsoAllowed={alsoAllowed} tabTitle={`${template.name} · ${TITLE}`}>
      <TemplateEditor key={template.id} template={template} canWrite={canWrite} detailsHead={head} />
    </MasterDataLayout>
  );
}
