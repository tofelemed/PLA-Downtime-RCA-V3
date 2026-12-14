import { useState } from 'react';
import { useRecordTransitionAllowance, useTransitionAllowance } from '@/api/v2/queries/reliability-policies';
import type { TransitionAllowanceView } from '@/api/v2/types/reliability';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { PLANT_WIDE_POLICY_MESSAGES } from '@/features/ux-kit/errors';
import type { FormStep } from '@/features/ux-kit/step-form';
import type { ReliabilityFormat } from '../shared/use-reliability-format';
import { policyScopeText } from './policy-version-line';
import { PolicySection } from './policy-section';
import { PolicyStepDialog } from './policy-step-dialog';
import { PolicySummary } from './policy-summary';
import { allowanceHelp, STORED_PLANNED_CHOICE, TRANSITION_CHOICES } from './stop-policy-help';
import { usePolicyRecord } from './use-policy-record';

const TITLE = 'Grade-change allowance';
const LOSS_CHOICE = TRANSITION_CHOICES[0];
const titleOf = (view: TransitionAllowanceView) => (view.transitionAllowanceInPlan === 'planned' ? STORED_PLANNED_CHOICE.title : LOSS_CHOICE.title);
/** Why Next is closed while loss is already in force (page 51 ruling 16). */
const ALREADY_LOSS = 'Grade changes already count against the plan.';

interface AllowanceDialogProps {
  unitId: string;
  view: TransitionAllowanceView;
  format: ReliabilityFormat;
  onClose: () => void;
}

/** The one choice a new version can make (5.1, decision 20), its text on the choice itself. */
function ChoiceStep({ choice, onChoose }: { choice: string; onChoose: () => void }) {
  return (
    <RadioGroup value={choice} onValueChange={onChoose} aria-label={TITLE} data-testid="transition-allowance-form">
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
  );
}

/** Choice → Review, sent for a second person's approval; the stored value is never posted back. */
function AllowanceDialog({ unitId, view, format, onClose }: AllowanceDialogProps) {
  const [choice, setChoice] = useState<typeof LOSS_CHOICE.value>(LOSS_CHOICE.value);
  const command = useRecordTransitionAllowance();
  const record = usePolicyRecord(TITLE, unitId, format);
  const unchanged = view.transitionAllowanceInPlan === choice;
  const steps: FormStep[] = [
    { key: 'choice', label: 'Choice', content: <ChoiceStep choice={choice} onChoose={() => setChoice(LOSS_CHOICE.value)} />, blockedReason: unchanged ? ALREADY_LOSS : null },
    { key: 'review', label: 'Review', content: <PolicySummary rows={[{ label: 'Grade changes', value: LOSS_CHOICE.title }, { label: 'Applies to', value: policyScopeText({ unitId: unitId || null }, unitId) }]} testId="allowance-review" /> },
  ];
  const submit = () => void record.record(() => command.submit({ ...(unitId ? { unitId } : {}), transitionAllowanceInPlan: choice }));
  return (
    <PolicyStepDialog
      title={`${TITLE}: new version`}
      testId="allowance-dialog"
      steps={steps}
      submitLabel="Send for approval"
      submitting={command.isPending}
      onSubmit={submit}
      record={record}
      context={PLANT_WIDE_POLICY_MESSAGES}
      onClose={onClose}
    />
  );
}

/** Engine 2.5.6: whether the unit's or plant's plan already allows for standard grade changes; the choice's meaning is in the "?". */
export function TransitionAllowanceControl({ unitId, canWrite, format }: { unitId: string; canWrite: boolean; format: ReliabilityFormat }) {
  const policy = useTransitionAllowance(unitId);
  const [open, setOpen] = useState(false);
  const dialog = open && canWrite && policy.data ? <AllowanceDialog unitId={unitId} view={policy.data} format={format} onClose={() => setOpen(false)} /> : null;
  return (
    <PolicySection title={TITLE} help={allowanceHelp()} canWrite={canWrite} ready={Boolean(policy.data)} onPropose={() => setOpen(true)} dialog={dialog}>
      <DataState state={dataStateOf(policy)} error={policy.error} onRetry={() => void policy.refetch()}>
        {policy.data && <PolicySummary rows={[{ label: 'Grade changes', value: titleOf(policy.data) }]} testId="transition-allowance" />}
      </DataState>
    </PolicySection>
  );
}
