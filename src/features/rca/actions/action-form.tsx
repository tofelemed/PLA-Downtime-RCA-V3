import { useId, useState } from 'react';
import type { RcaRecommendationItem } from '@/api/v2/types/rca';
import { useCreateRcaAction } from '@/api/v2/queries/rca-commands';
import { Button } from '@/features/ux-kit/controls/button';
import { Input } from '@/features/ux-kit/controls/input';
import { useAuth } from '@/contexts/AuthContext';
import { DateInput } from '@/features/ux-kit/date-inputs';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { FormField } from '@/features/ux-kit/form-field';
import { FORM_SELECT_CLASS, FormPart } from '@/features/ux-kit/form-part';
import { useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { RCA_ACTION_TYPES } from '@/api/v2/types/rca-workflow';
import { RCA_ACTION_TYPE_LABELS } from '@/features/ux-kit/labels/rca-labels';
import { REPORTING_CURRENCY } from '@/features/ux-kit/format/money-format';
import { RcaErrorAlert } from '../components/rca-error-alert';
import { FormFooter } from '../case/components/form-controls';
import { useRcaFormat } from '../use-rca-format';
import { asActionType, buildActionBody, EMPTY_ACTION_FORM, type ActionForm as Form } from '../model/action-form';
import { addActionBlockedReason } from '../model/action-form-reasons';
import { useOptionalCaseWorkspace } from '../case/case-context';
import { NativeChoice } from './native-choice';
import { OwnerSelect } from './owner-select';
import { RecommendationSelect } from './recommendation-select';
import { VerificationPlanFields } from './verification-plan-fields';

interface TextInputProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  inputMode?: 'numeric' | 'decimal';
  placeholder?: string;
  required?: boolean;
}

function TextInput({ id, label, value, onChange, inputMode, placeholder, required }: TextInputProps) {
  return (
    <FormField id={id} label={label} required={required}>
      <Input id={id} inputMode={inputMode} value={value} maxLength={255} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </FormField>
  );
}

const TYPE_OPTIONS: Array<[string, string]> = [['', 'Not chosen yet'], ...RCA_ACTION_TYPES.map((type): [string, string] => [type, RCA_ACTION_TYPE_LABELS[type]])];
const METRIC_OPTIONS: Array<[string, string]> = [['', 'None'], ['recurrences', 'Recurrences'], ['downtime_seconds', 'Downtime']];
/** A claim is in USD only (owner decision 9). */
const CURRENCY_OPTIONS: Array<[string, string]> = [['', 'No currency'], [REPORTING_CURRENCY, REPORTING_CURRENCY]];
const BASELINE_HINT = 'Counted from the same-mode history before the verification window.';

const asMetric = (value: string): Form['baselineMetric'] => (value === 'recurrences' || value === 'downtime_seconds' ? value : '');
const asCurrency = (value: string): Form['claimedCurrency'] => (value === REPORTING_CURRENCY ? REPORTING_CURRENCY : '');

interface PartProps {
  form: Form;
  set: (patch: Partial<Form>) => void;
}

function ActionPart({ form, set, recommendations }: PartProps & { recommendations: readonly RcaRecommendationItem[] }) {
  return (
    <FormPart title="Action">
      <TextInput id="action-title" label="Action" required value={form.title} onChange={(title) => set({ title })} />
      <OwnerSelect id="action-owner" selectClass={FORM_SELECT_CLASS} value={form.ownerId} onChange={(ownerId) => set({ ownerId })} />
      <NativeChoice id="action-type" label="Type of action" value={form.actionType} options={TYPE_OPTIONS} onChange={(value) => set({ actionType: asActionType(value) })} />
      {recommendations.length > 0 && (
        <RecommendationSelect id="action-recommendation" value={form.recommendationId} recommendations={recommendations} onChange={(value) => set({ recommendationId: value })} />
      )}
      <DateInput id="action-due" label="Due" value={form.dueDate} onChange={(dueDate) => set({ dueDate })} />
    </FormPart>
  );
}

function PlanPart({ form, set }: PartProps) {
  return (
    <FormPart title="Verification plan">
      <VerificationPlanFields idPrefix="action" value={form} onChange={set} />
      <DateInput id="action-window-start" label="Verify from" value={form.windowStart} onChange={(windowStart) => set({ windowStart })} />
      <DateInput id="action-window-end" label="Verify until" value={form.windowEnd} onChange={(windowEnd) => set({ windowEnd })} />
      <NativeChoice id="action-baseline" label="Baseline metric" hint={BASELINE_HINT} value={form.baselineMetric} options={METRIC_OPTIONS} onChange={(value) => set({ baselineMetric: asMetric(value) })} />
      <TextInput id="action-baseline-days" label="Baseline lookback (days)" inputMode="numeric" placeholder="RCA policy default" value={form.baselineDays} onChange={(baselineDays) => set({ baselineDays })} />
    </FormPart>
  );
}

function ClaimPart({ form, set }: PartProps) {
  return (
    <FormPart title="Claim">
      <TextInput id="action-claim" label="Claimed avoided loss" inputMode="decimal" value={form.claimed} onChange={(claimed) => set({ claimed })} />
      <NativeChoice id="action-claim-currency" label="Claim currency" value={form.claimedCurrency} options={CURRENCY_OPTIONS} onChange={(value) => set({ claimedCurrency: asCurrency(value) })} />
    </FormPart>
  );
}

/**
 * New action (page 19 ruling 37) in titled parts: Action (title, owner — you by default, any member of the plant —
 * type, implemented recommendation, due day), Verification plan (method, verifier, window, baseline metric and lookback)
 * and Claim. The baseline itself is counted from the history before the window. "Add action" says why it is disabled.
 */
export function ActionForm({ rcaId, recommendationId = '' }: { rcaId: string; recommendationId?: string }) {
  const { session } = useAuth();
  const { timezone } = useRcaFormat();
  const create = useCreateRcaAction();
  const recommendations = useOptionalCaseWorkspace()?.rca.recommendations ?? [];
  const initial: Form = { ...EMPTY_ACTION_FORM, ownerId: session?.user.id ?? '', recommendationId };
  const [form, setForm] = useState<Form>(initial);
  const set = (patch: Partial<Form>) => setForm((current) => ({ ...current, ...patch }));
  useUnsavedChangesGuard(JSON.stringify(form) !== JSON.stringify(initial));
  const submit = async () => {
    const created = await create.submit({ rcaId, body: buildActionBody(form, timezone) }).catch(() => null);
    if (created) setForm(initial);
  };
  const reason = addActionBlockedReason(form);
  const reasonId = useId();
  return (
    <div className="min-w-0 space-y-4" data-testid="action-form">
      <ActionPart form={form} set={set} recommendations={recommendations} />
      <PlanPart form={form} set={set} />
      <ClaimPart form={form} set={set} />
      {create.error ? <RcaErrorAlert error={create.error} /> : null}
      <FormFooter>
        <DisabledReason id={reasonId} reason={reason} />
        <Button size="sm" disabled={reason !== null || create.isPending} aria-describedby={reason ? reasonId : undefined} onClick={() => void submit()} data-testid="add-action">
          Add action
        </Button>
      </FormFooter>
    </div>
  );
}
