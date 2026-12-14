import { useState } from 'react';
import { useUpdateUser } from '@/api/v2/queries/administration-users';
import type { UserView } from '@/api/v2/types/administration';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { Button } from '@/features/ux-kit/controls/button';
import { describeError } from '@/features/ux-kit/errors';
import { StepForm, useSteps, type FormStep, type StepOutcome } from '@/features/ux-kit/step-form';
import { hasUnsavedChanges, useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { userStepKeys, userSteps } from './components/user-steps';
import { formOf, toUpdateInput, validateUserForm, type UserFormValues } from './model/user-form';
import { refusedStepKey } from './model/user-steps';

type EditResult = { kind: 'saved' } | { kind: 'refused'; error: unknown };

const NOTHING_CHANGED = 'Nothing changed.';

/** The edit's values and the save: only what changed is sent (`toUpdateInput`, as before); a new sign-in type asks first. */
function useEditUser(user: UserView) {
  const update = useUpdateUser();
  const [initial] = useState(() => formOf(user));
  const [values, setValues] = useState<UserFormValues>(initial);
  const [result, setResult] = useState<EditResult | null>(null);
  const [confirming, setConfirming] = useState(false);
  const guard = useUnsavedChangesGuard(hasUnsavedChanges(values, initial, [update.isPending, result?.kind === 'saved']));
  const body = toUpdateInput(values, user);
  const send = async () => {
    try {
      await update.submit({ id: user.id, body });
      setResult({ kind: 'saved' });
    } catch (error) {
      setResult({ kind: 'refused', error });
    }
  };
  const save = () => {
    if (values.role !== initial.role) setConfirming(true);
    else void send();
  };
  const set = (patch: Partial<UserFormValues>) => setValues((current) => ({ ...current, ...patch }));
  return { initial, values, set, save, send, confirming, setConfirming, result, setResult, guard, unchanged: Object.keys(body).length === 0, saving: update.isPending };
}

/** Saved (back to the user's facts) or refused (the reason and the way back to the step holding the refused field). */
function outcomeOf(result: EditResult | null, onDone: () => void, onBackToForm: () => void): StepOutcome | null {
  if (!result) return null;
  if (result.kind === 'saved') {
    return { kind: 'success', title: 'User updated', actions: <Button type="button" onClick={onDone} data-testid="edited-view">View user</Button> };
  }
  return {
    kind: 'error',
    title: 'The user was not updated',
    detail: describeError(result.error).message,
    actions: <Button type="button" onClick={onBackToForm} data-testid="edit-refused-back">Back to the form</Button>,
  };
}

/** The Review step waits for a change: an unchanged form sends nothing (as before, where Save then only went back). */
function withChangeGate(steps: FormStep[], unchanged: boolean): FormStep[] {
  return steps.map((step) => (step.key === 'review' && !step.blockedReason && unchanged ? { ...step, blockedReason: NOTHING_CHANGED } : step));
}

/**
 * Edit on the user page (owner 14 Dec 2026): Account → Roles → Review as a step form in place of the facts, then the
 * success or failure screen. Plant access is changed in its own card (each grant and removal at once, as before).
 */
export function EditUserForm({ user, onDone }: { user: UserView; onDone: () => void }) {
  const form = useEditUser(user);
  const keys = userStepKeys('edit');
  const steps = userSteps({ mode: 'edit', values: form.values, set: form.set, checks: validateUserForm(form.values, 'edit'), errors: {}, choosePlant: false, currentRole: form.initial.role });
  const state = useSteps(steps.length);
  const backToForm = () => {
    state.goTo(keys.indexOf(form.result?.kind === 'refused' ? refusedStepKey(form.result.error) : 'account'));
    form.setResult(null);
  };
  const cancel = async () => {
    if (await form.guard.confirmLeave()) onDone();
  };
  return (
    <>
      <StepForm testId="user-form" steps={withChangeGate(steps, form.unchanged)} state={state} submitLabel="Save changes" onSubmit={form.save} submitting={form.saving} onCancel={() => void cancel()} outcome={outcomeOf(form.result, onDone, backToForm)} />
      <ConfirmDialog
        open={form.confirming}
        onOpenChange={form.setConfirming}
        title={`Change the sign-in type of ${user.name}?`}
        description={`It also replaces the plant role it gave in ${user.tenantName ?? 'the home plant'}. The change is recorded in the audit log.`}
        confirmLabel="Change sign-in type"
        onConfirm={form.send}
      />
    </>
  );
}
