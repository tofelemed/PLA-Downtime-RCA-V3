import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { V2ApiError } from '@/api/v2/errors';
import { useCreateTask } from '@/api/v2/queries/administration-tasks';
import type { TaskView } from '@/api/v2/types/administration';
import { usePlantDates } from '@/features/admin/shared/use-plant-dates';
import { Button } from '@/features/ux-kit/controls/button';
import { FriendlyErrorAlert } from '@/features/ux-kit/errors';
import { withReturnTo } from '@/features/ux-kit/page-layout';
import { StepForm, useSteps, type StepOutcome } from '@/features/ux-kit/step-form';
import { useLatestSearchParams } from '@/features/ux-kit/use-latest-search-params';
import { useUnsavedChangesGuard } from '@/features/ux-kit/use-unsaved-changes-guard';
import { newTaskForm, toCreateTask, type TaskFormValues } from '../model/task-form';
import { TASK_MESSAGES } from '../model/task-messages';
import { useTaskReturn, type TaskReturn } from '../model/task-return';
import { taskFormSteps } from './task-form-steps';

const ASSIGNMENT_FIELDS = new Set(['assigneeId', 'priority', 'status', 'dueDate']);

/** The step holding what the server refused: Assignment for the assignee and its fields, else Task (title, link). */
function stepOfRefusal(error: unknown): number {
  if (!(error instanceof V2ApiError)) return 0;
  if (error.code === 'INVALID_ASSIGNEE') return 1;
  return error.fieldErrors.some((entry) => ASSIGNMENT_FIELDS.has(entry.field)) ? 1 : 0;
}

interface OutcomeInput {
  saved: TaskView | null;
  failure: unknown;
  back: TaskReturn;
  again: () => void;
  backToForm: () => void;
}

function outcomeOf({ saved, failure, back, again, backToForm }: OutcomeInput): StepOutcome | null {
  if (saved) {
    const actions = (
      <>
        <Button asChild>
          <Link to={withReturnTo(`/tasks/${encodeURIComponent(saved.id)}`, back.to)} data-testid="task-created-open">
            Open task
          </Link>
        </Button>
        <Button type="button" variant="secondary" onClick={again}>
          Add another
        </Button>
        <Button asChild variant="secondary">
          <Link to={back.to}>{back.label}</Link>
        </Button>
      </>
    );
    return { kind: 'success', title: 'Task created', detail: saved.title, actions };
  }
  if (failure === null) return null;
  const actions = (
    <Button type="button" onClick={backToForm} data-testid="task-refused-back">
      Back to the form
    </Button>
  );
  return { kind: 'error', title: 'The task was not created', detail: <FriendlyErrorAlert error={failure} context={TASK_MESSAGES} />, actions };
}

/**
 * New task as a step form (owner 13 Dec; P03 D10 pattern): Task · Assignment · Review, then the success screen (Open
 * task, Add another, back to the opener) or the refusal (Back to the form, at the step of the refused field). Only the
 * link it was opened with (`?linkType=RCA&linkId=…`) is filled in; the payload is unchanged.
 */
export function NewTaskForm() {
  const navigate = useNavigate();
  const [params] = useLatestSearchParams();
  const dates = usePlantDates();
  const create = useCreateTask();
  const back = useTaskReturn();
  const [initial] = useState<TaskFormValues>(() => newTaskForm(params.get('linkType'), params.get('linkId')));
  const [values, setValues] = useState<TaskFormValues>(initial);
  const [saved, setSaved] = useState<TaskView | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const set = (patch: Partial<TaskFormValues>) => setValues((current) => ({ ...current, ...patch }));
  const steps = taskFormSteps({ values, set });
  const state = useSteps(steps.length);
  useUnsavedChangesGuard(!saved && JSON.stringify(values) !== JSON.stringify(initial));
  const submit = async () => {
    setFailure(null);
    try {
      setSaved(await create.submit(toCreateTask(values, dates.endOfDay)));
    } catch (error) {
      setFailure(error);
    }
  };
  const again = () => {
    setValues(initial);
    setSaved(null);
    state.goTo(0);
  };
  const backToForm = () => {
    state.goTo(stepOfRefusal(failure));
    setFailure(null);
  };
  const outcome = outcomeOf({ saved, failure, back, again, backToForm });
  return <StepForm testId="task-form" steps={steps} state={state} submitLabel="Create task" onSubmit={() => void submit()} submitting={create.isPending} onCancel={() => navigate(back.to)} outcome={outcome} />;
}
