import { useState } from 'react';
import { useDraftLossAccountingVersion } from '@/api/v2/queries/loss-accounting';
import type { LossAccountingPolicyView, LossAccountingVersionView } from '@/api/v2/types/loss-accounting';
import { Button } from '@/features/ux-kit/controls/button';
import { DialogShell } from '@/features/ux-kit/controls/dialog-shell';
import { ConsoleRefusal } from '@/features/integration-console/components/console-refusal';
import { Field } from '@/features/integration-console/components/field';
import { NativeSelect } from '@/features/integration-console/components/native-select';
import { BackdateOverlapList } from '@/features/policy-backdate/backdate-overlap-list';
import { backdateBodyOf, backdateErrors, EMPTY_BACKDATE, overlapOf, type BackdateErrors } from '@/features/policy-backdate/backdate-model';
import { CommissioningBackdateFields } from '@/features/policy-backdate/commissioning-backdate-fields';
import { useBackdateText } from '@/features/policy-backdate/use-backdate-text';
import { StepForm, useSteps, type FormStep, type StepOutcome } from '@/features/ux-kit/step-form';
import { hasUnsavedChanges, useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { DeclaredFields } from './loss-accounting-declared-fields';
import { LossAccountingFacts } from './loss-accounting-facts';
import { BASIS_OPTIONS, initialLossAccountingForm, lossAccountingBody, lossAccountingErrors, withLossBasis, type LossAccountingFormErrors } from './loss-accounting-model';

const BACKDATE_STEP = 1;

/** The draft, its field problems and the commissioning backdate, with the send and its result. */
function useLossDraft(base: LossAccountingPolicyView) {
  const draft = useDraftLossAccountingVersion();
  const [initial] = useState(() => initialLossAccountingForm(base));
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<LossAccountingFormErrors>({});
  const [backdate, setBackdate] = useState(EMPTY_BACKDATE);
  const [backdateProblems, setBackdateProblems] = useState<BackdateErrors>({});
  const [sent, setSent] = useState<LossAccountingVersionView | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const set = <K extends keyof typeof values>(key: K, value: (typeof values)[K]) => setValues((v) => ({ ...v, [key]: value }));
  const checkBasis = () => {
    const found = lossAccountingErrors(values);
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
    draft.submit({ ...lossAccountingBody(values, base), ...backdateBodyOf(backdate) }).then(setSent, setFailure);
  };
  const body = lossAccountingBody(values, base);
  const preview: LossAccountingPolicyView = { ...base, ...body, accountingProductId: body.accountingProductId ?? null };
  const dirty = hasUnsavedChanges({ values, backdate }, { values: initial, backdate: EMPTY_BACKDATE }, [draft.isPending, sent !== null]);
  return { draft, values, setValues, set, errors, backdate, setBackdate, backdateProblems, checkBasis, checkBackdate, send, sent, failure, setFailure, preview, dirty };
}

type LossDraft = ReturnType<typeof useLossDraft>;

/** Step 1: the loss basis and, on a declared plant, its regime. */
function BasisStep({ form }: { form: LossDraft }) {
  const { values } = form;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field id="loss-basis" label="Loss basis">
        <NativeSelect id="loss-basis" testId="loss-basis" size="form" value={values.lossBasis} onChange={(v) => form.setValues(withLossBasis(values, v === 'declared' ? 'declared' : 'computed'))} options={BASIS_OPTIONS} />
      </Field>
      {values.lossBasis === 'declared' && <DeclaredFields values={values} errors={form.errors} set={form.set} />}
    </div>
  );
}

/** Saved: the version waits for its approver. Refused: the server's reason and the way back to the refused step. */
function outcomeOf(form: LossDraft, onClose: () => void, backTo: (step: number) => void): StepOutcome | null {
  if (form.sent) {
    return {
      kind: 'success',
      title: `Version ${form.sent.version} sent for approval`,
      detail: 'It applies once production accounting or the manager approves it.',
      actions: <Button type="button" onClick={onClose}>Close</Button>,
    };
  }
  if (form.failure === null) return null;
  const step = overlapOf(form.failure) ? BACKDATE_STEP : 0;
  return {
    kind: 'error',
    title: 'The draft was not saved',
    detail: (
      <div className="space-y-2">
        <ConsoleRefusal error={form.failure} />
        <BackdateOverlapList error={form.failure} />
      </div>
    ),
    actions: <Button type="button" onClick={() => backTo(step)}>Back to the form</Button>,
  };
}

/**
 * "Propose change" of loss accounting (owner 14 Dec 2026): a compact dialog with a step form — Loss basis, Effective
 * from, Review — then the success or failure screen. The draft is plant-wide and starts from `base` (the version in
 * force or the proposed one); it applies once production accounting or the manager approves it (never its author).
 * The client checks and the body are unchanged; the server checks the rest.
 */
export function LossAccountingDialog({ base, onClose }: { base: LossAccountingPolicyView; onClose: () => void }) {
  const form = useLossDraft(base);
  const backdateText = useBackdateText();
  useUnsavedChangesGuard(form.dirty);
  const steps: FormStep[] = [
    { key: 'basis', label: 'Loss basis', content: <BasisStep form={form} /> },
    {
      key: 'start',
      label: 'Effective from',
      content: <CommissioningBackdateFields idPrefix="loss" value={form.backdate} onChange={form.setBackdate} errors={form.backdateProblems} takesEffect="approval" />,
    },
    { key: 'review', label: 'Review', content: <LossAccountingFacts policy={form.preview} extra={[['Effective from', backdateText(form.backdate)]]} testId="loss-review" /> },
  ];
  const raw = useSteps(steps.length);
  const checks = [form.checkBasis, form.checkBackdate];
  const state = { ...raw, next: () => (checks[raw.current]?.() ?? true) && raw.next() };
  const backTo = (step: number) => {
    form.setFailure(null);
    raw.goTo(step);
  };
  return (
    <DialogShell open onOpenChange={(next) => !next && onClose()} size="md" title="Propose change: Loss accounting" testId="loss-accounting-dialog">
      <div data-testid="loss-accounting-form">
        <StepForm framed={false} testId="loss-steps" steps={steps} state={state} submitLabel="Send for approval" onSubmit={form.send} submitting={form.draft.isPending} onCancel={onClose} outcome={outcomeOf(form, onClose, backTo)} />
      </div>
    </DialogShell>
  );
}
