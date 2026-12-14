import type { RcaRecommendationItem } from '@/api/v2/types/rca';
import { RCA_ACTION_TYPES } from '@/api/v2/types/rca-workflow';
import { Input } from '@/features/ux-kit/controls/input';
import { DateInput } from '@/features/ux-kit/date-inputs';
import { FormField } from '@/features/ux-kit/form-field';
import { FORM_SELECT_CLASS, FormPart } from '@/features/ux-kit/form-part';
import { REPORTING_CURRENCY } from '@/features/ux-kit/format/money-format';
import { RCA_ACTION_TYPE_LABELS } from '@/features/ux-kit/labels/rca-labels';
import type { FormStep } from '@/features/ux-kit/step-form';
import { NativeChoice } from '../../actions/native-choice';
import { OwnerSelect } from '../../actions/owner-select';
import { RecommendationSelect } from '../../actions/recommendation-select';
import { VerificationPlanFields } from '../../actions/verification-plan-fields';
import { asActionType, verifierIsOwner, VERIFIER_IS_OWNER, type ActionForm } from '../../model/action-form';
import { ACTION_TITLE_MISSING, addActionBlockedReason } from '../../model/action-form-reasons';
import { ActionFormReview } from './action-form-review';

export const TYPE_OPTIONS: Array<[string, string]> = [['', 'Not chosen'], ...RCA_ACTION_TYPES.map((type): [string, string] => [type, RCA_ACTION_TYPE_LABELS[type]])];
export const METRIC_OPTIONS: Array<[string, string]> = [['', 'None'], ['recurrences', 'Recurrences'], ['downtime_seconds', 'Downtime']];
export const CLAIM_LABEL = `Claimed avoided loss (${REPORTING_CURRENCY})`;

const asMetric = (value: string): ActionForm['baselineMetric'] => (value === 'recurrences' || value === 'downtime_seconds' ? value : '');

export interface StepProps {
  form: ActionForm;
  set: (patch: Partial<ActionForm>) => void;
}

function ActionStep({ form, set, recommendations }: StepProps & { recommendations: readonly RcaRecommendationItem[] }) {
  return (
    <FormPart>
      <FormField id="action-title" label="Action" required className="sm:col-span-2">
        <Input id="action-title" value={form.title} maxLength={255} onChange={(e) => set({ title: e.target.value })} />
      </FormField>
      <OwnerSelect id="action-owner" selectClass={FORM_SELECT_CLASS} value={form.ownerId} onChange={(ownerId) => set({ ownerId })} />
      <NativeChoice id="action-type" label="Type of action" value={form.actionType} options={TYPE_OPTIONS} onChange={(value) => set({ actionType: asActionType(value) })} />
      {recommendations.length > 0 && (
        <RecommendationSelect id="action-recommendation" value={form.recommendationId} recommendations={recommendations} onChange={(recommendationId) => set({ recommendationId })} />
      )}
      <DateInput id="action-due" label="Due" value={form.dueDate} onChange={(dueDate) => set({ dueDate })} />
    </FormPart>
  );
}

function PlanStep({ form, set }: StepProps) {
  return (
    <FormPart>
      <VerificationPlanFields idPrefix="action" value={form} onChange={set} />
      <DateInput id="action-window-start" label="Verify from" value={form.windowStart} onChange={(windowStart) => set({ windowStart })} />
      <DateInput id="action-window-end" label="Verify until" value={form.windowEnd} onChange={(windowEnd) => set({ windowEnd })} />
      <NativeChoice id="action-baseline" label="Baseline metric" value={form.baselineMetric} options={METRIC_OPTIONS} onChange={(value) => set({ baselineMetric: asMetric(value) })} />
      <FormField id="action-baseline-days" label="Baseline lookback (days)">
        <Input id="action-baseline-days" inputMode="numeric" placeholder="RCA policy default" value={form.baselineDays} onChange={(e) => set({ baselineDays: e.target.value })} />
      </FormField>
    </FormPart>
  );
}

/** USD only (owner decision 9): the amount is the claim; its currency is USD whenever an amount is typed. */
function ClaimStep({ form, set }: StepProps) {
  return (
    <FormPart>
      <FormField id="action-claim" label={CLAIM_LABEL}>
        <Input id="action-claim" inputMode="decimal" value={form.claimed} onChange={(e) => set({ claimed: e.target.value })} />
      </FormField>
    </FormPart>
  );
}

/**
 * The four steps of Add action (P03 D10): Action · Verification plan · Claim · Review — the same fields as the former
 * form, no preset value; a missing title closes step 1, a verifier who owns the action closes step 2 (it stays a field
 * error there), and Review sends.
 */
export function actionFormSteps(props: StepProps & { recommendations: readonly RcaRecommendationItem[] }): FormStep[] {
  const { form } = props;
  return [
    { key: 'action', label: 'Action', content: <ActionStep {...props} />, blockedReason: form.title.trim() === '' ? ACTION_TITLE_MISSING : null },
    { key: 'plan', label: 'Verification plan', content: <PlanStep {...props} />, blockedReason: verifierIsOwner(form) ? VERIFIER_IS_OWNER : null },
    { key: 'claim', label: 'Claim', content: <ClaimStep {...props} /> },
    { key: 'review', label: 'Review', content: <ActionFormReview form={form} recommendations={props.recommendations} />, blockedReason: addActionBlockedReason(form) },
  ];
}
