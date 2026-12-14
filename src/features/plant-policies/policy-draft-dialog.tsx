import { useState, type ReactNode } from 'react';
import { useCreatePolicyDraft } from '@/api/v2/queries/plant-policies';
import type { PlantPolicyKind, PolicyVersionView } from '@/api/v2/types/plant-policies';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/features/ux-kit/controls/button';
import { DialogShell } from '@/features/ux-kit/controls/dialog-shell';
import { Field } from '@/features/integration-console/components/field';
import { BackdateOverlapList } from '@/features/policy-backdate/backdate-overlap-list';
import { backdateBodyOf, backdateErrors, EMPTY_BACKDATE, overlapOf, type BackdateErrors } from '@/features/policy-backdate/backdate-model';
import { CommissioningBackdateFields } from '@/features/policy-backdate/commissioning-backdate-fields';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { StepForm, useSteps, type FormStep, type StepOutcome } from '@/features/ux-kit/step-form';
import type { FormBinding } from './fields/field-controls';
import { CoverageGateFields } from './fields/coverage-gate-fields';
import { MonthCloseFields } from './fields/month-close-fields';
import { OeeCoreFields } from './fields/oee-core-fields';
import { SlaFields } from './fields/sla-fields';
import { ToleranceFields } from './fields/tolerance-fields';
import { WorkReminderFields } from './fields/work-reminder-fields';
import type { Body } from './model/policy-body';
import { initialPolicyForm, policyCreateBody, policyFormErrors, type FormErrors } from './model/policy-form';
import { POLICY_KINDS } from './model/policy-kinds';
import { PolicyDraftReview } from './policy-draft-review';

const BACKDATE_STEP = 1;

function KindFields({ kind, form }: { kind: PlantPolicyKind; form: FormBinding }): ReactNode {
  switch (kind) {
    case 'month_close':
      return <MonthCloseFields form={form} />;
    case 'reconciliation_sla':
      return <SlaFields form={form} />;
    case 'coverage_gate':
      return <CoverageGateFields form={form} />;
    case 'reconciliation_tolerance':
      return <ToleranceFields form={form} />;
    case 'oee_policy':
      return <OeeCoreFields form={form} />;
    case 'rca_policy':
      return null;
    case 'work_reminders':
      return <WorkReminderFields form={form} />;
  }
}

export interface PolicyDraftDialogProps {
  kind: PlantPolicyKind;
  /** the body of the version in force the draft starts from */
  base: Body;
  unitId: string | null;
  onDone: () => void;
}

/** The draft, its client checks, the commissioning backdate, the send and its result. */
function usePolicyDraft({ kind, base, unitId }: PolicyDraftDialogProps) {
  const create = useCreatePolicyDraft(kind);
  const [form, setForm] = useState(() => initialPolicyForm(kind, base, unitId));
  const [errors, setErrors] = useState<FormErrors>({});
  const [backdate, setBackdate] = useState(EMPTY_BACKDATE);
  const [backdateProblems, setBackdateProblems] = useState<BackdateErrors>({});
  const [sent, setSent] = useState<PolicyVersionView | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const binding: FormBinding = { fields: form.fields, errors, set: (name, value) => setForm((f) => ({ ...f, fields: { ...f.fields, [name]: value } })) };
  const checkRule = () => {
    const found = policyFormErrors(kind, form);
    setErrors(found);
    return Object.keys(found).length === 0;
  };
  const checkBackdate = () => {
    const found = backdateErrors(backdate);
    setBackdateProblems(found);
    return Object.keys(found).length === 0;
  };
  const send = () => {
    setFailure(null);
    create.submit({ ...policyCreateBody(kind, form), ...backdateBodyOf(backdate) }).then(setSent, setFailure);
  };
  const setNotes = (notes: string) => setForm((f) => ({ ...f, notes }));
  return { create, form, binding, backdate, setBackdate, backdateProblems, checkRule, checkBackdate, send, sent, failure, setFailure, setNotes };
}

type PolicyDraft = ReturnType<typeof usePolicyDraft>;

/** Step 2: the note kept in the version history and the commissioning backdate. */
function StartStep({ draft }: { draft: PolicyDraft }) {
  return (
    <div className="space-y-3">
      <Field id="policy-notes" label={<span title="Shown in the version history">Note</span>}>
        <Textarea id="policy-notes" rows={2} maxLength={2000} value={draft.form.notes} onChange={(event) => draft.setNotes(event.target.value)} data-testid="policy-notes" />
      </Field>
      <CommissioningBackdateFields idPrefix="policy" value={draft.backdate} onChange={draft.setBackdate} errors={draft.backdateProblems} takesEffect="approval" />
    </div>
  );
}

/** Sent: the version waits for its second person. Refused: the server's reason and the way back to the refused step. */
function outcomeOf(draft: PolicyDraft, onDone: () => void, backTo: (step: number) => void): StepOutcome | null {
  if (draft.sent) {
    return {
      kind: 'success',
      title: `Version ${draft.sent.version} sent for approval`,
      detail: 'It comes into force once another approver approves it.',
      actions: <Button type="button" onClick={onDone}>Close</Button>,
    };
  }
  if (draft.failure === null) return null;
  const step = overlapOf(draft.failure) ? BACKDATE_STEP : 0;
  return {
    kind: 'error',
    title: 'The draft was not saved',
    detail: (
      <div className="space-y-2">
        <FriendlyErrorAlert error={draft.failure} title="The server refused the draft" />
        <BackdateOverlapList error={draft.failure} />
      </div>
    ),
    actions: <Button type="button" onClick={() => backTo(step)}>Back to the form</Button>,
  };
}

/**
 * "Propose change" of a plant rule (owner 14 Dec 2026): a compact dialog with a step form — the rule's fields, the note
 * and effective date, Review — then the success or failure screen. It starts from the version in force; nothing changes
 * until another approver approves it. The checks and the body are unchanged; the server decides the rest.
 */
export function PolicyDraftDialog(props: PolicyDraftDialogProps) {
  const draft = usePolicyDraft(props);
  const label = POLICY_KINDS[props.kind].label;
  const steps: FormStep[] = [
    { key: 'rule', label: 'Rule', content: <div className="space-y-4"><KindFields kind={props.kind} form={draft.binding} /></div> },
    { key: 'start', label: 'Effective from', content: <StartStep draft={draft} /> },
    { key: 'review', label: 'Review', content: <PolicyDraftReview kind={props.kind} form={draft.form} backdate={draft.backdate} /> },
  ];
  const raw = useSteps(steps.length);
  const checks = [draft.checkRule, draft.checkBackdate];
  const state = { ...raw, next: () => (checks[raw.current]?.() ?? true) && raw.next() };
  const backTo = (step: number) => {
    draft.setFailure(null);
    raw.goTo(step);
  };
  return (
    <DialogShell open onOpenChange={(next) => !next && props.onDone()} size="md" title={`Propose change: ${label}`} testId="policy-draft-dialog">
      <div data-testid="policy-draft-form">
        <StepForm framed={false} testId="policy-steps" steps={steps} state={state} submitLabel="Send for approval" onSubmit={draft.send} submitting={draft.create.isPending} onCancel={props.onDone} outcome={outcomeOf(draft, props.onDone, backTo)} />
      </div>
    </DialogShell>
  );
}
