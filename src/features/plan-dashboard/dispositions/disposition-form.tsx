import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { LotDispositionView, PeriodDetailView } from '@/api/v2/types/periods';
import { DISPOSITION_MESSAGES } from '@/features/ux-kit/errors';
import { StepForm, useSteps, type StepOutcome } from '@/features/ux-kit/step-form';
import type { DispositionFormValues } from '../model/disposition-form';
import { DISPOSITION_FIELDS } from '../model/disposition-fields';
import type { PeriodEntryState } from '../model/period-entry-state';
import { refusedOutcome, savedOutcome } from '../components/period-form-outcome';
import { DISPOSITION_STEPS, dispositionSteps } from './disposition-steps';
import { useDispositionForm } from './use-disposition-form';

export interface DispositionFormProps {
  period: PeriodDetailView;
  timezone: string;
  backTo: string;
  /** the period page's navigation state, handed back by Cancel (page 12 ruling 14) */
  backState?: PeriodEntryState;
  /** "Open period" after the record: receives the saved row */
  onSaved: (saved: LotDispositionView) => void;
  /** pre-filled values, e.g. a correction of an approved disposition (`correctionOf`) */
  initial?: DispositionFormValues;
}

type Form = ReturnType<typeof useDispositionForm>;

/** The end of the form: recorded (or the correction proposed), with "Open period", or refused, with the reason and "Back to edit". */
function useOutcome(form: Form, correction: boolean, onSaved: DispositionFormProps['onSaved']): StepOutcome | null {
  const [dismissed, setDismissed] = useState<unknown>(null);
  const { saved, propose } = form;
  if (saved) return savedOutcome(correction ? 'Correction proposed' : 'Disposition recorded', () => onSaved(saved));
  if (propose.error === null || propose.error === dismissed) return null;
  return refusedOutcome({ error: propose.error, messages: DISPOSITION_MESSAGES, fields: DISPOSITION_FIELDS, onBack: () => setDismissed(propose.error) });
}

/**
 * SME E3 (page 12; owner P02 step form): what became of (part of) a lot made on the period's unit — or a recovery of
 * reprocessed material — in four steps, Lot · Production interval · Evidence (optional) · Review, then the outcome. The
 * actuals align to the production interval, not to the lab release. Next checks the step's own fields; the save runs
 * every check. Fields, ids, defaults, checks, the payload and the unsaved-changes guard are unchanged.
 */
export function DispositionForm({ period, timezone, backTo, backState, onSaved, initial }: DispositionFormProps) {
  const form = useDispositionForm(period, initial);
  const navigate = useNavigate();
  const steps = useSteps(DISPOSITION_STEPS.length);
  const correction = Boolean(form.state.values.supersedesId);
  const outcome = useOutcome(form, correction, onSaved);
  const next = () => {
    if (form.checkStep(DISPOSITION_STEPS[steps.current].fields)) steps.next();
  };
  const save = () =>
    void form.save().then((found) => {
      const at = DISPOSITION_STEPS.findIndex((step) => step.fields.some((field) => found[field]));
      if (at >= 0) steps.goTo(at);
    });
  const cancel = () => void form.confirmLeave().then((leave) => leave && navigate(backTo, { state: backState }));
  return (
    <StepForm
      testId="disposition-form"
      steps={dispositionSteps({ form: form.state, period, timezone, uom: form.uom })}
      state={{ ...steps, next }}
      submitLabel={correction ? 'Propose the correction' : 'Record disposition'}
      onSubmit={save}
      submitting={form.propose.isPending}
      onCancel={cancel}
      outcome={outcome}
    />
  );
}
