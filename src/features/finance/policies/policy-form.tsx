import { Link, useNavigate } from 'react-router-dom';
import type { Capabilities } from '@/features/auth/capabilities';
import type { DefaultBasis, ValuationPolicyView } from '@/api/v2/types/valuation';
import { Button } from '@/features/ux-kit/controls/button';
import { usePlantDates } from '@/features/codes-admin/hooks/use-plant-dates';
import { StepForm, useSteps, type FormStep, type StepOutcome } from '@/features/ux-kit/step-form';
import { useCalendarPreference } from '@/lib/dates';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { selfApprovalNote } from '@/features/ux-kit/format/self-approval-note';
import { FinanceRefusalAlert } from '../components/finance-refusal-alert';
import { policyVersionResult } from '../model/finance-save-results';
import { POLICY_FIELD_VOCABULARY } from '../model/policy-field-vocabulary';
import { EconomicFields } from './economic-fields';
import { NotesPart, StartPart, ValuationViewPart } from './policy-form-parts';
import { PolicyReview } from './policy-review';
import { stepOfFields, usePolicyForm, type PolicyFormState } from './use-policy-form';

export interface PolicyFormProps {
  source: ValuationPolicyView | null;
  /** default basis of a fresh version (the version in force) */
  freshBasis?: DefaultBasis | null;
  /** where Cancel goes (a fixed link, never browser history) */
  cancelTo: string;
}

/** Saved: the version page and the list. Refused: the reason and the way back to the step of the refused field. */
function outcomeOf(form: PolicyFormState, capabilities: Capabilities, backTo: (step: number) => void): StepOutcome | null {
  if (form.saved) {
    const result = policyVersionResult(form.saved, capabilities, () => undefined);
    return {
      kind: 'success',
      title: result.title,
      detail: `${result.message}${selfApprovalNote(capabilities.isSuperAdmin, 'version')}`,
      actions: (
        <>
          <Button asChild><Link to={result.viewPath ?? '/finance'}>{result.viewLabel}</Link></Button>
          <Button asChild variant="secondary"><Link to={result.listPath}>{`Back to ${result.listLabel}`}</Link></Button>
        </>
      ),
    };
  }
  if (!form.refusalShown) return null;
  const step = stepOfFields(Object.keys(form.serverErrors));
  return {
    kind: 'error',
    title: 'The version was not saved',
    detail: <FinanceRefusalAlert error={form.failure} fields={POLICY_FIELD_VOCABULARY} />,
    actions: <Button type="button" onClick={() => backTo(step)}>Back to the form</Button>,
  };
}

/**
 * A new valuation policy version, not approved yet, as a step form (owner 14 Dec 2026): Valuation view → Economic view →
 * Start → Review, then the success screen (View policy version · Back to Valuation) or the refusal with the way back to
 * the refused step. A finance approver (not the author) records the sign-off afterwards (SME V1). The checks and the
 * request body are unchanged.
 */
export function PolicyForm({ source, freshBasis = null, cancelTo }: PolicyFormProps) {
  const { timezone } = usePlantDates();
  const calendar = useCalendarPreference().calendar;
  const capabilities = useCapabilities();
  const navigate = useNavigate();
  const form = usePolicyForm(source, freshBasis);
  const parts = { values: form.values, set: form.set, fieldError: form.fieldError };
  const steps: FormStep[] = [
    { key: 'view', label: 'Valuation view', content: <ValuationViewPart {...parts} /> },
    { key: 'economic', label: 'Economic view', content: <EconomicFields values={form.values.economic} errors={form.fieldError} onChange={(economic) => form.set('economic', economic)} /> },
    {
      key: 'start',
      label: 'Start',
      content: (
        <div className="space-y-4">
          <StartPart {...parts} timezone={timezone} calendar={calendar} errors={{ ...form.serverErrors, ...form.errors }} saveError={form.failure} />
          <NotesPart {...parts} />
        </div>
      ),
    },
    { key: 'review', label: 'Review', content: <PolicyReview values={form.values} /> },
  ];
  const raw = useSteps(steps.length);
  const state = { ...raw, next: () => form.checkStep(raw.current) && raw.next() };
  const submit = () => {
    const invalid = form.firstInvalidStep();
    if (invalid === null) form.save();
    else raw.goTo(invalid);
  };
  const backTo = (step: number) => {
    form.closeRefusal();
    raw.goTo(step);
  };
  return (
    <div data-testid="policy-form">
      <StepForm
        testId="policy-steps"
        steps={steps}
        state={state}
        submitLabel="Save version (not approved)"
        onSubmit={submit}
        submitting={form.create.isPending}
        onCancel={() => navigate(cancelTo)}
        outcome={outcomeOf(form, capabilities, backTo)}
      />
    </div>
  );
}
