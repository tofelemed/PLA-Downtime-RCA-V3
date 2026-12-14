import { useNavigate, useParams } from 'react-router-dom';
import { DataState } from '@/features/ux-kit/data-state';
import { StepForm, useSteps } from '@/features/ux-kit/step-form';
import type { VerificationChecklistView } from '../api/master-data-types';
import { VERIFICATION_CHECKLISTS } from '../api/record-resource';
import type { RecordListLink } from '../hooks/record-save-result';
import { useRecordBack } from '../hooks/use-record-back';
import { refusedOutcome, stepOfFields, useCreatedOutcome } from '../plant-equipment/create-outcome';
import { useStepCreate } from '../plant-equipment/use-step-create';
import { CHECKLIST_STEP_FIELDS, checklistCreateSteps } from './checklist-create-steps';
import { checklistBodyOf, checklistDraftOf, validateChecklist, type ChecklistBody, type ChecklistDraft } from './checklist-form-model';
import { ChecklistRecord } from './checklist-record';
import { libraryParentOf, RcaLibraryRecordPage } from './rca-library-layout';
import { useRcaLibraryAccess } from './use-rca-library-access';

const LIST = { to: '/master-data/rca/checklists', label: 'Verification checklists' };
const checklistPath = (id: string) => `/master-data/rca/checklists/${id}`;

/**
 * The new checklist as a step form (owner 14 Dec 2026): details → items → review, then the success screen (View
 * checklist, Add another, the way back) or the failure screen. The body is the create body as before, without a color.
 */
function NewChecklistForm({ back }: { back: RecordListLink }) {
  const navigate = useNavigate();
  const form = useStepCreate<ChecklistDraft, VerificationChecklistView, ChecklistBody>({ source: VERIFICATION_CHECKLISTS, initial: checklistDraftOf(null), validate: validateChecklist, toCreate: checklistBodyOf });
  const steps = checklistCreateSteps(form);
  const state = useSteps(steps.length);
  const addAnother = () => {
    form.addAnother();
    state.goTo(0);
  };
  const backToForm = () => {
    form.clearFailure();
    state.goTo(stepOfFields(CHECKLIST_STEP_FIELDS, steps.map((step) => step.key), form.errors));
  };
  const created = useCreatedOutcome({ source: VERIFICATION_CHECKLISTS, kind: 'Checklist', created: form.created, detailPath: checklistPath, list: back, onAddAnother: addAnother });
  const cancel = async () => {
    if (await form.confirmLeave()) navigate(back.to);
  };
  return (
    <StepForm
      testId="checklist-form"
      steps={steps}
      state={state}
      submitLabel="Create checklist"
      onSubmit={() => void form.save()}
      submitting={form.saving}
      onCancel={() => void cancel()}
      outcome={created ?? refusedOutcome(form.failure, 'Checklist', backToForm)}
    />
  );
}

/** "RCA library › New checklist" for master-data writers; an RCA writer who opens the address reads why not. */
function NewChecklistPage({ back, parent }: { back: RecordListLink; parent: RecordListLink }) {
  const { alsoAllowed, canWrite } = useRcaLibraryAccess();
  return (
    <RcaLibraryRecordPage title="New checklist" parent={parent} alsoAllowed={alsoAllowed}>
      {canWrite ? <NewChecklistForm back={back} /> : <DataState state="no-permission" detail="Your roles in this plant read the RCA library; master-data writers add checklists." />}
    </RcaLibraryRecordPage>
  );
}

/** `/master-data/rca/checklists/new` and `/master-data/rca/checklists/:checklistId` (Configuration › RCA library). */
export function ChecklistDetailPage() {
  const { checklistId } = useParams<{ checklistId: string }>();
  const back = useRecordBack(LIST, []);
  const parent = libraryParentOf(back);
  if (!checklistId) return <NewChecklistPage back={back} parent={parent} />;
  return <ChecklistRecord checklistId={checklistId} back={back} parent={parent} />;
}
