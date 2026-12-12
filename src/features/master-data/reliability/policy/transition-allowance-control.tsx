import { useState } from 'react';
import { useRecordTransitionAllowance, useTransitionAllowance } from '@/api/v2/queries/reliability-policies';
import type { TransitionAllowanceView } from '@/api/v2/types/reliability';
import { Button } from '@/features/ux-kit/controls/button';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { PLANT_WIDE_POLICY_MESSAGES } from '@/features/ux-kit/errors';
import { SaveFailureAlert } from '@/features/ux-kit/save-result';
import type { ReliabilityFormat } from '../shared/use-reliability-format';
import { PolicySection } from './policy-section';
import { allowanceHelp, STORED_PLANNED_CHOICE, TRANSITION_CHOICES } from './stop-policy-help';
import { PolicySummary } from './policy-summary';
import { usePolicyEditor } from './use-policy-editor';
import type { PolicySaveFeedback } from './use-policy-save-feedback';

interface ChoiceFormProps {
  unitId: string;
  view: TransitionAllowanceView;
  /** the section's save feedback: its result dialog outlives this form's side panel */
  saving: PolicySaveFeedback;
  /** closes the side panel (the choice is dropped) */
  onCancel: () => void;
}

const LOSS_CHOICE = TRANSITION_CHOICES[0];
const titleOf = (view: TransitionAllowanceView) => (view.transitionAllowanceInPlan === 'planned' ? STORED_PLANNED_CHOICE.title : LOSS_CHOICE.title);
/** Why Send is disabled while loss is already in force (page 51 ruling 16). */
const ALREADY_LOSS = 'Grade changes already count against the plan.';

function ChoiceForm({ unitId, view, saving, onCancel }: ChoiceFormProps) {
  // 5.1 (decision 20): the only choice a new version can make; the stored value is never posted back
  const [choice, setChoice] = useState<typeof LOSS_CHOICE.value>(LOSS_CHOICE.value);
  const record = useRecordTransitionAllowance();
  const body = { ...(unitId ? { unitId } : {}), transitionAllowanceInPlan: choice };
  const unchanged = view.transitionAllowanceInPlan === choice;
  // a refusal stays in the red alert at the top, with the choice kept
  const save = () => saving.record(() => record.submit(body)).catch(() => null);
  return (
    <div className="max-w-2xl space-y-3" data-testid="transition-allowance-form">
      <SaveFailureAlert error={saving.feedback.failure} context={PLANT_WIDE_POLICY_MESSAGES} />
      <RadioGroup value={choice} onValueChange={() => setChoice(LOSS_CHOICE.value)} aria-label="Grade-change allowance">
        {TRANSITION_CHOICES.map((c) => (
          <div key={c.value} className="flex items-start gap-2 rounded border p-3">
            <RadioGroupItem id={`allowance-${c.value}`} value={c.value} className="mt-1" />
            <Label htmlFor={`allowance-${c.value}`} className="space-y-1 font-normal">
              <span className="block font-medium">{c.title}</span>
              <span className="block text-sm text-muted-foreground">{c.text}</span>
            </Label>
          </div>
        ))}
      </RadioGroup>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <DisabledReason id="allowance-reason" reason={unchanged ? ALREADY_LOSS : null} />
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="button" disabled={record.isPending || unchanged} aria-describedby={unchanged ? 'allowance-reason' : undefined} onClick={() => void save()}>
          Send for approval
        </Button>
      </div>
    </div>
  );
}

/** The chosen title alone; its explanation is in the card help (page 51 ruling 12), the version in the strip (ruling 8). */
function AllowanceSummary({ view }: { view: TransitionAllowanceView }) {
  return <PolicySummary rows={[{ label: 'Grade changes', value: titleOf(view) }]} testId="transition-allowance" />;
}

/** Engine 2.5.6: whether the unit's or plant's plan already allows for standard grade changes; the choice opens in a side panel. */
export function TransitionAllowanceControl({ unitId, canWrite, format }: { unitId: string; canWrite: boolean; format: ReliabilityFormat }) {
  const policy = useTransitionAllowance(unitId);
  const editor = usePolicyEditor('Grade-change allowance', unitId, format);
  const form = canWrite && policy.data ? <ChoiceForm key={`${unitId}-${policy.data.id}`} unitId={unitId} view={policy.data} saving={editor.saving} onCancel={() => editor.setOpen(false)} /> : null;
  return (
    <PolicySection title="Grade-change allowance" help={allowanceHelp()} editor={editor} form={form}>
      <DataState state={dataStateOf(policy)} error={policy.error} onRetry={() => void policy.refetch()}>
        {policy.data && <AllowanceSummary view={policy.data} />}
      </DataState>
    </PolicySection>
  );
}
