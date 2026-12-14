import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import type { RcaEvidenceItem } from '@/api/v2/types/rca';
import { Button } from '@/features/ux-kit/controls/button';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { StepForm, useSteps, type FormStep, type StepOutcome } from '@/features/ux-kit/step-form';
import { useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { useRcaFormat } from '../../use-rca-format';
import { EMPTY_EVIDENCE_FORM, evidenceFormOf, type EvidenceForm } from '../../model/evidence-form';
import { SubPageHead } from '../analysis/sub-page-head';
import { useCaseWorkspace } from '../case-context';
import { AttachmentsField } from './attachments-field';
import { EvidenceClassificationFields, EvidenceDetailsFields, EvidenceTaskFields, TITLE_REQUIRED } from './evidence-fields';
import { EvidenceReview } from './evidence-review';
import { stepOfFailure, useEvidenceSave } from './use-evidence-save';
import { SeriesFields } from './series-fields';

const UPLOADING = 'Files are still uploading.';

/** Why the form cannot go on: a title first (every step after Details), then the uploads (Files and Review). */
function blockedAt(form: EvidenceForm, uploading: boolean, step: 'details' | 'files' | 'other'): string | null {
  if (form.title.trim() === '') return TITLE_REQUIRED;
  return uploading && step !== 'details' && step !== 'other' ? UPLOADING : null;
}

interface StepsInput {
  form: EvidenceForm;
  change: (patch: Partial<EvidenceForm>) => void;
  rcaId: string;
  busy: boolean;
  setBusy: (busy: boolean) => void;
  titleTouched: boolean;
  touchTitle: () => void;
}

/** Details (with the historian query of a time-series item) · Classification · Request · Files · Review (P03 D10). */
function evidenceSteps({ form, change, rcaId, busy, setBusy, titleTouched, touchTitle }: StepsInput): FormStep[] {
  const details = (
    <div className="space-y-4">
      <EvidenceDetailsFields form={form} onChange={change} titleTouched={titleTouched} onTitleBlur={touchTitle} />
      {form.type === 'Time Series' && <SeriesFields value={form.series} onChange={(series) => change({ series })} />}
    </div>
  );
  return [
    { key: 'details', label: 'Details', content: details, blockedReason: blockedAt(form, busy, 'details') },
    { key: 'classification', label: 'Classification', content: <EvidenceClassificationFields form={form} onChange={change} />, blockedReason: blockedAt(form, busy, 'other') },
    { key: 'request', label: 'Request', content: <EvidenceTaskFields form={form} onChange={change} />, blockedReason: blockedAt(form, busy, 'other') },
    {
      key: 'files',
      label: 'Files',
      content: <AttachmentsField rcaId={rcaId} value={form.attachments} onChange={(attachments) => change({ attachments })} onBusy={setBusy} />,
      blockedReason: blockedAt(form, busy, 'files'),
    },
    { key: 'review', label: 'Review', content: <EvidenceReview form={form} />, blockedReason: blockedAt(form, busy, 'files') },
  ];
}

interface OutcomeInput {
  saved: RcaEvidenceItem | null;
  failure: unknown;
  editing: boolean;
  itemPath: (id: string) => string;
  actions: { addAnother: () => void; backToStep: () => void; backToList: () => void };
}

/** Saved: the item, open it or add another; refused: the server's reason and the way back to the refused step. */
function outcomeOf({ saved, failure, editing, itemPath, actions }: OutcomeInput): StepOutcome | null {
  if (saved) {
    return {
      kind: 'success',
      title: editing ? 'Evidence saved' : 'Evidence added',
      detail: saved.title,
      actions: (
        <>
          <Button type="button" variant="secondary" onClick={actions.backToList}>
            Back to evidence
          </Button>
          {!editing && (
            <Button type="button" variant="secondary" onClick={actions.addAnother} data-testid="evidence-add-another">
              Add another
            </Button>
          )}
          <Button asChild>
            <Link to={itemPath(saved.id)}>Open the evidence item</Link>
          </Button>
        </>
      ),
    };
  }
  if (failure === null) return null;
  return {
    kind: 'error',
    title: 'The evidence was not saved',
    detail: <FriendlyErrorAlert error={failure} />,
    actions: (
      <Button type="button" onClick={actions.backToStep}>
        Back to the form
      </Button>
    ),
  };
}

/** The step form of one evidence item: new (empty, D11) or the stored item to change. */
function EvidenceStepForm({ existing }: { existing: RcaEvidenceItem | undefined }) {
  const { rca, basePath } = useCaseWorkspace();
  const { timezone } = useRcaFormat();
  const { search, state } = useLocation();
  const navigate = useNavigate();
  const [initial, setInitial] = useState<EvidenceForm>(() => (existing ? evidenceFormOf(existing, timezone) : EMPTY_EVIDENCE_FORM));
  const [form, setForm] = useState<EvidenceForm>(initial);
  const [busy, setBusy] = useState(false);
  const [titleTouched, setTitleTouched] = useState(false);
  const saving = useEvidenceSave(existing);
  useUnsavedChangesGuard(!saving.saved && JSON.stringify(form) !== JSON.stringify(initial));
  const change = (patch: Partial<EvidenceForm>) => setForm((current) => ({ ...current, ...patch }));
  const steps = evidenceSteps({ form, change, rcaId: rca.id, busy, setBusy, titleTouched, touchTitle: () => setTitleTouched(true) });
  const stepState = useSteps(steps.length);
  const go = (pathname: string) => navigate({ pathname, search }, { state });
  const itemPath = (id: string) => `${basePath}/evidence/${encodeURIComponent(id)}`;
  const addAnother = () => {
    setInitial(EMPTY_EVIDENCE_FORM);
    setForm(EMPTY_EVIDENCE_FORM);
    setTitleTouched(false);
    saving.clear();
    stepState.goTo(0);
  };
  const backToStep = () => {
    stepState.goTo(stepOfFailure(saving.failure, steps.map((step) => step.key)));
    saving.clear();
  };
  const actions = { addAnother, backToStep, backToList: () => go(`${basePath}/evidence`) };
  const outcome = outcomeOf({ saved: saving.saved, failure: saving.failure, editing: existing !== undefined, itemPath, actions });
  return (
    <StepForm
      testId="evidence-form"
      steps={steps}
      state={stepState}
      submitLabel={existing ? 'Save evidence' : 'Add evidence'}
      onSubmit={() => void saving.save(form)}
      submitting={saving.isPending}
      onCancel={() => go(existing ? itemPath(existing.id) : `${basePath}/evidence`)}
      outcome={outcome}
    />
  );
}

/**
 * `/rca/:caseId/evidence/new` and `…/:evidenceId/edit` (P03 D10, D11, D16): "<investigation> › Add evidence" as a step
 * form — Details · Classification · Request · Files · Review, then the success or failure screen. Type, 5P, severity and
 * request status start empty; the payload and the title rule are unchanged; leaving with changes asks first.
 */
export function EvidenceFormPage() {
  const { rca, readOnly, basePath } = useCaseWorkspace();
  const { evidenceId } = useParams();
  const existing = evidenceId ? rca.evidence.find((entry) => entry.id === evidenceId) : undefined;
  if (readOnly || (evidenceId && !existing)) return <Navigate to={`${basePath}/evidence`} replace />;
  return (
    <div className="space-y-3">
      <SubPageHead title={existing ? `Edit ${existing.title}` : 'Add evidence'} parentPath="/evidence" />
      <EvidenceStepForm key={existing?.id ?? 'new'} existing={existing} />
    </div>
  );
}
