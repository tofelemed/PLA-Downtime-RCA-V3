import { useNavigate, useParams } from 'react-router-dom';
import { DataState } from '@/features/ux-kit/data-state';
import { StepForm, useSteps } from '@/features/ux-kit/step-form';
import type { RcaTemplateView } from '../api/master-data-types';
import { RCA_TEMPLATES } from '../api/record-resource';
import type { RecordListLink } from '../hooks/record-save-result';
import { useRecordBack } from '../hooks/use-record-back';
import { refusedOutcome, stepOfFields, useCreatedOutcome } from '../plant-equipment/create-outcome';
import { useStepCreate } from '../plant-equipment/use-step-create';
import { libraryParentOf, RcaLibraryRecordPage } from './rca-library-layout';
import { TEMPLATE_STEP_FIELDS, templateCreateSteps } from './template-create-steps';
import { templateBodyOf, templateDraftOf, validateTemplate, type TemplateBody, type TemplateDraft } from './template-form-model';
import { TemplateRecord } from './template-record';
import { useRcaLibraryAccess } from './use-rca-library-access';

const LIST = { to: '/master-data/rca/templates', label: 'RCA templates' };
const templatePath = (id: string) => `/master-data/rca/templates/${id}`;

/**
 * The new template as a step form (owner 14 Dec 2026): details → checklists → logic tree → review, then the success screen
 * (View template, Add another, the way back) or the failure screen. The body is the create body as before.
 */
function NewTemplateForm({ back }: { back: RecordListLink }) {
  const navigate = useNavigate();
  const form = useStepCreate<TemplateDraft, RcaTemplateView, TemplateBody>({ source: RCA_TEMPLATES, initial: templateDraftOf(null), validate: validateTemplate, toCreate: templateBodyOf });
  const steps = templateCreateSteps(form);
  const state = useSteps(steps.length);
  const addAnother = () => {
    form.addAnother();
    state.goTo(0);
  };
  const backToForm = () => {
    form.clearFailure();
    state.goTo(stepOfFields(TEMPLATE_STEP_FIELDS, steps.map((step) => step.key), form.errors));
  };
  const created = useCreatedOutcome({ source: RCA_TEMPLATES, kind: 'RCA template', created: form.created, detailPath: templatePath, list: back, onAddAnother: addAnother });
  const cancel = async () => {
    if (await form.confirmLeave()) navigate(back.to);
  };
  return (
    <StepForm
      testId="template-form"
      steps={steps}
      state={state}
      submitLabel="Create template"
      onSubmit={() => void form.save()}
      submitting={form.saving}
      onCancel={() => void cancel()}
      outcome={created ?? refusedOutcome(form.failure, 'RCA template', backToForm)}
    />
  );
}

/** "RCA library › New template" for master-data writers; an RCA writer who opens the address reads why not. */
function NewTemplatePage({ back, parent }: { back: RecordListLink; parent: RecordListLink }) {
  const { alsoAllowed, canWrite } = useRcaLibraryAccess();
  return (
    <RcaLibraryRecordPage title="New template" parent={parent} alsoAllowed={alsoAllowed}>
      {canWrite ? <NewTemplateForm back={back} /> : <DataState state="no-permission" detail="Your roles in this plant read the RCA library; master-data writers add templates." />}
    </RcaLibraryRecordPage>
  );
}

/** `/master-data/rca/templates/new` and `/master-data/rca/templates/:templateId` (Configuration › RCA library). */
export function RcaTemplateDetailPage() {
  const { templateId } = useParams<{ templateId: string }>();
  const back = useRecordBack(LIST, []);
  const parent = libraryParentOf(back);
  if (!templateId) return <NewTemplatePage back={back} parent={parent} />;
  return <TemplateRecord templateId={templateId} back={back} parent={parent} />;
}
