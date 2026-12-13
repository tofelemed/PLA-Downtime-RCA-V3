import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { StepForm, useSteps } from '@/features/ux-kit/step-form';
import { useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import type { PlanningRefs } from '../hooks/use-planning-refs';
import { usePlanForm, type PlanFormMode } from '../hooks/use-plan-form';
import { CreateVersionConfirm } from './create-version-confirm';
import { savedOutcome, useRefusedOutcome } from './plan-form-outcome';
import { planFormSteps } from './plan-form-steps';

export interface PlanFormProps {
  mode: PlanFormMode;
  refs: PlanningRefs;
  /** where Cancel goes: the address that opened the form, else the list or the plan page */
  cancelTo: string;
}

/** The four steps of the plan form. */
const STEP_COUNT = 4;

/**
 * The plan form (page 35, step-wise since 13 Dec 2026): Plan & window, Targets, Products, Review, then the result in
 * the panel's place — saved, with "Open plan" and "All plans", or refused, with the reason and the way back. "Save
 * draft" saves a new plan or a draft; "Create version" asks first (QA P-3). No default rate anywhere: the targets come
 * from the preview on the plan page. Leaving with unsaved entries asks first (QA P-5), Cancel included.
 */
export function PlanForm({ mode, refs, cancelTo }: PlanFormProps) {
  const form = usePlanForm(mode, refs.timezone);
  const navigate = useNavigate();
  const state = useSteps(STEP_COUNT);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState<unknown>(null);
  const [confirming, setConfirming] = useState(false);
  const { confirmLeave } = useUnsavedChangesGuard(form.dirty && savedId === null);
  const refused = useRefusedOutcome(form.error === dismissed ? null : form.error, () => setDismissed(form.error));
  const save = async () => {
    const planId = await form.submit();
    if (planId) setSavedId(planId);
  };
  const creating = mode.kind === 'new-version';
  return (
    <>
      <StepForm
        testId="plan-form"
        steps={planFormSteps({ form, mode, refs })}
        state={state}
        submitLabel={creating ? 'Create version' : 'Save draft'}
        onSubmit={creating ? () => setConfirming(form.validate()) : () => void save()}
        submitting={form.pending}
        onCancel={() => void confirmLeave().then((leave) => leave && navigate(cancelTo))}
        outcome={savedId ? savedOutcome(mode, savedId) : refused}
      />
      {mode.kind === 'new-version' && <CreateVersionConfirm open={confirming} onOpenChange={setConfirming} plan={mode.plan} version={mode.version} pending={form.pending} onConfirm={save} />}
    </>
  );
}
