import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { PeriodAdjustmentView, PeriodDetailView } from '@/api/v2/types/periods';
import { ADJUSTMENT_MESSAGES } from '@/features/ux-kit/errors';
import { useProductNames } from '@/features/ux-kit/labels';
import { StepForm, useSteps, type StepOutcome } from '@/features/ux-kit/step-form';
import { useCalendarPreference } from '@/lib/dates';
import { ADJUSTMENT_FIELDS, productOptions } from '../model/adjustment-form';
import type { PeriodEntryState } from '../model/period-entry-state';
import { refusedOutcome, savedOutcome } from '../components/period-form-outcome';
import { ADJUSTMENT_STEPS, adjustmentSteps } from './adjustment-steps';
import { useAdjustmentForm } from './use-adjustment-form';

export interface AdjustmentFormProps {
  period: PeriodDetailView;
  timezone: string;
  backTo: string;
  /** the period page's navigation state, handed back by Cancel (page 11 ruling 12) */
  backState?: PeriodEntryState;
  /** "Open period" after the proposal: receives the saved adjustment */
  onSaved: (saved: PeriodAdjustmentView) => void;
}

/** The end of the form: proposed, with "Open period", or refused, with the server's reason and "Back to edit". */
function useOutcome(form: ReturnType<typeof useAdjustmentForm>, onSaved: AdjustmentFormProps['onSaved']): StepOutcome | null {
  const [dismissed, setDismissed] = useState<unknown>(null);
  const { saved, propose } = form;
  if (saved) return savedOutcome('Adjustment proposed', () => onSaved(saved));
  if (propose.error === null || propose.error === dismissed) return null;
  return refusedOutcome({ error: propose.error, messages: ADJUSTMENT_MESSAGES, fields: ADJUSTMENT_FIELDS, onBack: () => setDismissed(propose.error) });
}

/**
 * Propose a correction of one product's measured actuals in the period (page 11; owner P02 step form): Correction ·
 * Reason & evidence · Measurement window (optional) · Review, then the outcome. Next checks the step's own fields; the
 * save runs every check. Fields, ids, defaults, checks, the payload and the unsaved-changes guard are unchanged.
 */
export function AdjustmentForm({ period, timezone, backTo, backState, onSaved }: AdjustmentFormProps) {
  const form = useAdjustmentForm(period);
  const navigate = useNavigate();
  const steps = useSteps(ADJUSTMENT_STEPS.length);
  const products = useProductNames();
  const options = productOptions(period.slices, products.nameOf, { timeZone: timezone, ...useCalendarPreference() });
  const outcome = useOutcome(form, onSaved);
  const next = () => {
    if (form.checkStep(ADJUSTMENT_STEPS[steps.current].fields)) steps.next();
  };
  const save = () =>
    void form.save().then((found) => {
      const at = ADJUSTMENT_STEPS.findIndex((step) => step.fields.some((field) => found[field]));
      if (at >= 0) steps.goTo(at);
    });
  const cancel = () => void form.confirmLeave().then((leave) => leave && navigate(backTo, { state: backState }));
  return (
    <StepForm
      testId="adjustment-form"
      steps={adjustmentSteps({ form: form.state, period, options, timezone })}
      state={{ ...steps, next }}
      submitLabel="Propose adjustment"
      onSubmit={save}
      submitting={form.propose.isPending}
      onCancel={cancel}
      outcome={outcome}
    />
  );
}
