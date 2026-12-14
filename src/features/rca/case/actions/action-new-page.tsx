import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { V2ApiError } from '@/api/v2/errors';
import { useCreateRcaAction } from '@/api/v2/queries/rca-commands';
import type { RcaActionView } from '@/api/v2/types/rca';
import { Button } from '@/features/ux-kit/controls/button';
import { REPORTING_CURRENCY } from '@/features/ux-kit/format/money-format';
import { PageHeader } from '@/features/ux-kit/page-layout';
import { StepForm, useSteps, type StepOutcome } from '@/features/ux-kit/step-form';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { useCanWriteRca } from '../../actions/use-can-write-rca';
import { RcaErrorAlert } from '../../components/rca-error-alert';
import { ACTION_FOR_RECOMMENDATION_PARAM, actionPathOf } from '../../model/action-anchor';
import { buildActionBody, EMPTY_ACTION_FORM, type ActionForm } from '../../model/action-form';
import { useRcaFormat } from '../../use-rca-format';
import { useCaseWorkspace } from '../case-context';
import { actionFormSteps } from './action-form-steps';

const PLAN_FIELDS = /^(verifierId|verificationMethod|verificationWindow|baseline)/;

/** The step holding the field the server refused: the plan for verifier, window and baseline, the claim for the claim. */
function stepOfRefusal(error: unknown): number {
  if (!(error instanceof V2ApiError)) return 0;
  if (error.code === 'VERIFIER_IS_OWNER' || error.code.startsWith('BASELINE')) return 1;
  const fields = error.fieldErrors.map((entry) => entry.field);
  if (fields.some((field) => PLAN_FIELDS.test(field))) return 1;
  return fields.some((field) => field.startsWith('claimed')) ? 2 : 0;
}

/** USD only (owner decision 9): a typed claim is sent in USD, the one currency the server accepts with it. */
const withClaimCurrency = (form: ActionForm): ActionForm => ({ ...form, claimedCurrency: form.claimed.trim() ? REPORTING_CURRENCY : '' });

interface OutcomeInput {
  saved: RcaActionView | null;
  failure: unknown;
  basePath: string;
  again: () => void;
  backToForm: () => void;
}

function outcomeOf({ saved, failure, basePath, again, backToForm }: OutcomeInput): StepOutcome | null {
  if (saved) {
    const actions = (
      <>
        <Button asChild>
          <Link to={actionPathOf(basePath, saved.id)} data-testid="action-created-open">
            Open action
          </Link>
        </Button>
        <Button type="button" variant="secondary" onClick={again}>
          Add another
        </Button>
        <Button asChild variant="secondary">
          <Link to={`${basePath}/actions`}>Actions</Link>
        </Button>
      </>
    );
    return { kind: 'success', title: 'Action added', detail: saved.title, actions };
  }
  if (failure === null) return null;
  const back = (
    <Button type="button" onClick={backToForm} data-testid="action-refused-back">
      Back to the form
    </Button>
  );
  return { kind: 'error', title: 'The action was not added', detail: <RcaErrorAlert error={failure} />, actions: back };
}

/** Add action as a step form; `?recommendation=<id>` chooses the recommendation it implements (no other value is preset). */
function AddActionForm() {
  const { rca, basePath } = useCaseWorkspace();
  const navigate = useNavigate();
  const [params] = useLatestSearchParams();
  const { timezone } = useRcaFormat();
  const create = useCreateRcaAction();
  const [initial] = useState<ActionForm>(() => ({ ...EMPTY_ACTION_FORM, recommendationId: params.get(ACTION_FOR_RECOMMENDATION_PARAM) ?? '' }));
  const [form, setForm] = useState<ActionForm>(initial);
  const [saved, setSaved] = useState<RcaActionView | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const set = (patch: Partial<ActionForm>) => setForm((current) => ({ ...current, ...patch }));
  const steps = actionFormSteps({ form, set, recommendations: rca.recommendations });
  const state = useSteps(steps.length);
  useUnsavedChangesGuard(!saved && JSON.stringify(form) !== JSON.stringify(initial));
  const submit = async () => {
    setFailure(null);
    try {
      setSaved(await create.submit({ rcaId: rca.id, body: buildActionBody(withClaimCurrency(form), timezone) }));
    } catch (error) {
      setFailure(error);
    }
  };
  const again = () => {
    setForm({ ...EMPTY_ACTION_FORM });
    setSaved(null);
    state.goTo(0);
  };
  const backToForm = () => {
    state.goTo(stepOfRefusal(failure));
    setFailure(null);
  };
  const outcome = outcomeOf({ saved, failure, basePath, again, backToForm });
  return <StepForm testId="action-form" steps={steps} state={state} submitLabel="Add action" onSubmit={() => void submit()} submitting={create.isPending} onCancel={() => navigate(`${basePath}/actions`)} outcome={outcome} />;
}

/**
 * `/rca/:caseId/actions/new` (P03 D10): "<investigation> › Add action", the step form Action · Verification plan · Claim ·
 * Review, then the success or failure screen. Readers and a closed investigation go back to the Actions tab.
 */
export function ActionNewPage() {
  const { rca, basePath } = useCaseWorkspace();
  const canWriteRca = useCanWriteRca();
  if (!canWriteRca) return <Navigate to={`${basePath}/actions`} replace />;
  return (
    <div className="space-y-4" data-testid="action-new">
      <PageHeader parent={{ to: `${basePath}/actions`, label: rca.title }} title="Add action" />
      <AddActionForm />
    </div>
  );
}
