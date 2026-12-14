import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCreateUser } from '@/api/v2/queries/administration-users';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { Button } from '@/features/ux-kit/controls/button';
import { describeError } from '@/features/ux-kit/errors';
import { StepForm, useSteps, type StepOutcome } from '@/features/ux-kit/step-form';
import { hasUnsavedChanges, useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { userStepKeys, userSteps } from './components/user-steps';
import { grantFailureText, grantPlantRoles, type PlantRoleGrantFailure } from './model/grant-plant-roles';
import { EMPTY_USER_FORM, toCreateInput, validateUserForm, type UserFormValues } from './model/user-form';
import { refusedStepKey } from './model/user-steps';

type CreateResult = { kind: 'created'; id: string; name: string; failures: PlantRoleGrantFailure[] } | { kind: 'refused'; error: unknown };

/**
 * The new user's values and the save: the user is created with the same body as before, then each chosen plant role is
 * granted in the home plant (`grantPlantRoles`, the Plant access card's grant); a role the server refuses is named on
 * the success screen.
 */
function useNewUser() {
  const create = useCreateUser();
  const [values, setValues] = useState<UserFormValues>(EMPTY_USER_FORM);
  const [result, setResult] = useState<CreateResult | null>(null);
  const [saving, setSaving] = useState(false);
  useUnsavedChangesGuard(hasUnsavedChanges(values, EMPTY_USER_FORM, [saving, result?.kind === 'created']));
  const save = async () => {
    setSaving(true);
    try {
      const user = await create.submit(toCreateInput(values));
      const failures = await grantPlantRoles({ userId: user.id, roles: values.plantRoles, tenantId: values.tenantId });
      setResult({ kind: 'created', id: user.id, name: user.name, failures });
    } catch (error) {
      setResult({ kind: 'refused', error });
    } finally {
      setSaving(false);
    }
  };
  const set = (patch: Partial<UserFormValues>) => setValues((current) => ({ ...current, ...patch }));
  const reset = () => {
    setValues(EMPTY_USER_FORM);
    setResult(null);
  };
  return { values, set, save, saving, result, clearResult: () => setResult(null), reset };
}

interface OutcomeActions {
  back: string;
  onAddAnother: () => void;
  onBackToForm: () => void;
}

/** Created (View user, Add another, back to the list; a refused plant role named) or refused (the reason, back to the step). */
function outcomeOf(result: CreateResult | null, actions: OutcomeActions): StepOutcome | null {
  if (!result) return null;
  if (result.kind === 'refused') {
    return {
      kind: 'error',
      title: 'The user was not created',
      detail: describeError(result.error).message,
      actions: <Button type="button" onClick={actions.onBackToForm} data-testid="create-refused-back">Back to the form</Button>,
    };
  }
  const refused = result.failures.map(grantFailureText);
  return {
    kind: 'success',
    title: 'User created',
    detail: refused.length ? <ul className="space-y-1" data-testid="grant-failures">{refused.map((line) => <li key={line}>{line}</li>)}</ul> : result.name,
    actions: (
      <>
        <Button asChild data-testid="created-view"><Link to={`/users/${result.id}`}>View user</Link></Button>
        <Button type="button" variant="secondary" onClick={actions.onAddAnother}>Add another</Button>
        <Button asChild variant="secondary"><Link to={actions.back}>Back to User management</Link></Button>
      </>
    ),
  };
}

/**
 * `/users/new` (owner 14 Dec 2026): Account → Roles → Plant access → Review as a step form, each Next waiting for its
 * step's checks (the reason on hover), then the success screen or the failure screen with the way back to the step
 * holding the refused field. Same validation and requests as the former one-page form.
 */
export function NewUserForm({ back }: { back: string }) {
  const navigate = useNavigate();
  const { isSuperAdmin, roles } = useCapabilities();
  const form = useNewUser();
  const keys = userStepKeys('create');
  const steps = userSteps({ mode: 'create', values: form.values, set: form.set, checks: validateUserForm(form.values, 'create'), errors: {}, choosePlant: isSuperAdmin || roles.includes('OrgAdmin') });
  const state = useSteps(steps.length);
  const outcome = outcomeOf(form.result, {
    back,
    onAddAnother: () => {
      form.reset();
      state.goTo(0);
    },
    onBackToForm: () => {
      state.goTo(keys.indexOf(form.result?.kind === 'refused' ? refusedStepKey(form.result.error) : 'account'));
      form.clearResult();
    },
  });
  return <StepForm testId="user-form" steps={steps} state={state} submitLabel="Create user" onSubmit={() => void form.save()} submitting={form.saving} onCancel={() => navigate(back)} outcome={outcome} />;
}
