import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { V2ApiError } from '@/api/v2/errors';
import { SENT_FOR_APPROVAL } from '@/features/plant-policies/sent-for-approval';
import { Button } from '@/features/ux-kit/controls/button';
import { describeError } from '@/features/ux-kit/errors';
import { StepForm, useSteps, type StepOutcome } from '@/features/ux-kit/step-form';
import { hasUnsavedChanges, useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { PolicyRuleCards } from './policy-rule-cards';
import { useCreateRcaPolicy, type RcaPolicyInput, type RcaPolicyVersion } from './rca-policy-api';
import { draftErrors, draftOf, inputOf, type RcaPolicyDraft } from './rca-policy-draft';
import { rulesDraftOf, rulesErrors, rulesInputOf, type RcaRulesDraft } from './rca-policy-rules-draft';
import { policyHref, type PolicyScope } from './rca-policy-scope';
import { policySteps, stepIndexOf, stepOfRefusal } from './rca-policy-steps';
import type { SetDraft } from './rca-policy-trigger-fields';

/** The typed values, prefilled from the version in force, their messages and the request they make (null while one is wrong). */
function usePolicyDraft(current: RcaPolicyVersion, unitId: string | null) {
  const [start] = useState(() => ({ draft: draftOf(current), rules: rulesDraftOf(current) }));
  const [draft, setDraft] = useState<RcaPolicyDraft>(start.draft);
  const [rules, setRules] = useState<RcaRulesDraft>(start.rules);
  const set: SetDraft = (key, value) => setDraft((old) => ({ ...old, [key]: value }));
  const setRule = <K extends keyof RcaRulesDraft>(key: K, value: RcaRulesDraft[K]) => setRules((old) => ({ ...old, [key]: value }));
  const triggers = inputOf(draft, unitId);
  const ruleInput = rulesInputOf(rules, current);
  const input: RcaPolicyInput | null = triggers && ruleInput ? { ...triggers, ...ruleInput } : null;
  const changed = (paused: readonly boolean[]) => hasUnsavedChanges({ draft, rules }, start, paused);
  return { draft, rules, set, setRule, input, changed, errors: draftErrors(draft), ruleErrors: rulesErrors(rules) };
}

/** A card's Propose opens its step: the steps before it count as passed (they hold the version in force, all valid). */
function useOpenAtStep(step: string | null, next: () => void) {
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    for (let at = 0; at < stepIndexOf(step); at += 1) next();
  }, [step, next]);
}

/** The review: the version as it will be sent, in the In force cards (display only: the request is `input`). */
function ReviewCards({ current, input }: { current: RcaPolicyVersion; input: RcaPolicyInput | null }) {
  if (!input) return null;
  return <PolicyRuleCards policy={{ ...current, ...input } as RcaPolicyVersion} />;
}

/** The end of the form: sent for approval, with the way back; or refused, with the reason and the step to correct. */
function outcomeOf(sent: boolean, failure: unknown, scope: PolicyScope, onBack: () => void): StepOutcome | null {
  if (sent) {
    return {
      kind: 'success',
      title: 'Version sent for approval',
      detail: SENT_FOR_APPROVAL,
      actions: <Button asChild data-testid="rca-policy-sent-back"><Link to={policyHref(scope.unitId)}>Back to RCA triggers</Link></Button>,
    };
  }
  if (!failure) return null;
  return {
    kind: 'error',
    title: 'The version was not sent',
    detail: describeError(failure).message,
    actions: <Button type="button" onClick={onBack} data-testid="rca-policy-refused-back">Back to the form</Button>,
  };
}

export interface RcaPolicyFormProps {
  current: RcaPolicyVersion;
  scope: PolicyScope;
  /** the step a card's Propose opened (`?step=`) */
  initialStep: string | null;
  /** Cancel: back to In force */
  onCancel: () => void;
}

/**
 * New version (owner 14 Dec 2026): a step form prefilled from the version in force — triggers, critical assets and money
 * limit, effectiveness, FMEA and 5-Why, methods, review with the reason — then "Send for approval" and the result screen.
 * A step's Next waits while one of its values is out of range; the request is today's (`RcaPolicyInput`).
 */
export function RcaPolicyForm({ current, scope, initialStep, onCancel }: RcaPolicyFormProps) {
  const create = useCreateRcaPolicy();
  const form = usePolicyDraft(current, scope.unitId);
  const [sent, setSent] = useState(false);
  const [failure, setFailure] = useState<unknown>(null);
  const { confirmLeave } = useUnsavedChangesGuard(form.changed([create.isPending, sent]));
  const steps = policySteps({ ...form, complete: form.input !== null, review: <ReviewCards current={current} input={form.input} /> });
  const state = useSteps(steps.length);
  useOpenAtStep(initialStep, state.next);
  const submit = () => {
    if (!form.input || create.isPending) return;
    setFailure(null);
    void create.submit(form.input).then(() => setSent(true), (error: unknown) => setFailure(error));
  };
  const backToForm = () => {
    const fields = failure instanceof V2ApiError ? failure.fieldErrors.map((entry) => entry.field) : [];
    setFailure(null);
    state.goTo(stepOfRefusal(fields));
  };
  const cancel = async () => {
    if (await confirmLeave()) onCancel();
  };
  return (
    <StepForm
      testId="rca-policy-form"
      steps={steps}
      state={state}
      submitLabel="Send for approval"
      onSubmit={submit}
      submitting={create.isPending}
      onCancel={() => void cancel()}
      outcome={outcomeOf(sent, failure, scope, backToForm)}
    />
  );
}
