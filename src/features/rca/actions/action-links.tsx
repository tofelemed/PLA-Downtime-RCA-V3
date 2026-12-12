import { Link } from 'react-router-dom';
import type { RcaActionView } from '@/api/v2/types/rca';
import { labelOf, TASK_STATUS_LABELS } from '@/features/ux-kit/labels';
import { useCurrentAddress, withReturnTo } from '@/features/ux-kit/page-layout';
import { WarningNote } from '@/features/ux-kit/report-look';
import { CreateTaskButton } from '../case/actions/create-task-button';
import { useOptionalCaseWorkspace, type CaseWorkspaceValue } from '../case/case-context';
import { LINK_CLASS } from '@/features/ux-kit/link-class';

const CLOSED_TASK = new Set(['Completed', 'Cancelled']);

type LinkedAction = Pick<RcaActionView, 'id' | 'title' | 'ownerId' | 'dueDate' | 'status' | 'recommendationId' | 'linkedTask' | 'taskCompletedAt'>;

/** True when the action has a task that is still open (the server allows only one). */
const hasOpenTask = (action: Pick<RcaActionView, 'linkedTask'>) => Boolean(action.linkedTask && !CLOSED_TASK.has(action.linkedTask.status));

/** The task's page returns here (page 28 ruling 12). */
function TaskLine({ action, canCreate }: { action: LinkedAction; canCreate: boolean }) {
  const here = useCurrentAddress();
  const task = action.linkedTask;
  return (
    <span className="inline-flex flex-wrap items-center gap-2" data-testid="action-task">
      {task && (
        <span>
          Task:{' '}
          <Link to={withReturnTo(`/tasks/${encodeURIComponent(task.id)}`, here)} className={LINK_CLASS}>
            {labelOf(TASK_STATUS_LABELS, task.status)}
          </Link>
        </span>
      )}
      {canCreate && !hasOpenTask(action) && <CreateTaskButton action={action} />}
    </span>
  );
}

const FINISHED = new Set(['done', 'cancelled']);

const mayCreateTask = (action: LinkedAction, workspace: CaseWorkspaceValue | null, canWrite: boolean) =>
  canWrite && workspace !== null && !workspace.readOnly && !FINISHED.has(action.status);

function linkFacts(action: LinkedAction, workspace: CaseWorkspaceValue | null, canWrite: boolean) {
  const recommendation = workspace?.rca.recommendations.find((rec) => rec.id === action.recommendationId);
  const canCreate = mayCreateTask(action, workspace, canWrite);
  const pendingEvidence = Boolean(action.taskCompletedAt) && action.status !== 'done';
  const visible = Boolean(action.recommendationId || action.linkedTask) || canCreate || pendingEvidence;
  return { recommendationTitle: recommendation?.title ?? 'a removed recommendation', canCreate, pendingEvidence, visible };
}

/**
 * Item 5: the recommendation an action implements, its Task Management task (status, link, create) and
 * a one-line warning note when the task is completed but the action is not (page 19 ruling 35: a sentence, not a
 * status badge): a done task never completes the action.
 */
export function ActionLinks({ action, canWrite }: { action: LinkedAction; canWrite: boolean }) {
  const { recommendationTitle, canCreate, pendingEvidence, visible } = linkFacts(action, useOptionalCaseWorkspace(), canWrite);
  if (!visible) return null;
  return (
    <div className="space-y-1 text-muted-foreground" data-testid="action-links">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {action.recommendationId && (
          <span data-testid="action-recommendation">Implements: {recommendationTitle}</span>
        )}
        <TaskLine action={action} canCreate={canCreate} />
      </div>
      {pendingEvidence && (
        <WarningNote lead="Task completed" testId="action-task-completed-hint">
          — record completion evidence to complete the action.
        </WarningNote>
      )}
    </div>
  );
}
