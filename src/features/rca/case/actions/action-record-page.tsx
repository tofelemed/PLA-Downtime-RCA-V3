import { useState } from 'react';
import { Navigate, useLocation, useParams } from 'react-router-dom';
import { useVerifyRcaAction } from '@/api/v2/queries/rca-commands';
import { useRcaActions } from '@/api/v2/queries/rca-cases';
import type { RcaActionView } from '@/api/v2/types/rca';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { PageHeader } from '@/features/ux-kit/page-layout';
import { useActionAccess } from '../../actions/use-action-access';
import { useActionStatusChange } from '../../actions/use-action-status-change';
import { useCompletionForm } from '../../actions/use-completion-form';
import { RcaErrorAlert } from '../../components/rca-error-alert';
import { useCaseWorkspace } from '../case-context';
import { ActionCompletionCard } from './action-completion-card';
import { ActionEditDialog } from './action-edit-dialog';
import { ActionEffectivenessCard } from './action-effectiveness-card';
import { ActionHeaderActions } from './action-header-actions';
import { ActionLabels } from './action-labels';
import { ActionPlanCard } from './action-plan-card';
import { ActionTaskCard } from './action-task-card';

/**
 * The title row of an action's page (P03 D9, D16): "<investigation> › <action>" with the investigation's Actions as the
 * parent link, the actions top right, the label row under the title. (Built here until the workspace's sub page frame
 * takes the title row over.)
 */
function ActionRecord({ action }: { action: RcaActionView }) {
  const { rca, basePath } = useCaseWorkspace();
  const { search } = useLocation();
  const access = useActionAccess(action);
  const completion = useCompletionForm(action, access);
  const verify = useVerifyRcaAction();
  const status = useActionStatusChange();
  const [editing, setEditing] = useState(false);
  const error = verify.error ?? status.error;
  return (
    <div className="space-y-4" data-testid="action-record">
      <PageHeader
        parent={{ to: `${basePath}/actions${search}`, label: rca.title }}
        title={action.title}
        meta={<ActionLabels action={action} />}
        actions={<ActionHeaderActions action={action} access={access} completion={completion} verify={verify} status={status} onEdit={() => setEditing(true)} />}
      />
      {error ? <RcaErrorAlert error={error} /> : null}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <ActionPlanCard action={action} />
        <ActionCompletionCard action={action} access={access} completion={completion} />
        <ActionEffectivenessCard action={action} />
        <ActionTaskCard action={action} />
      </div>
      {editing && <ActionEditDialog key={action.rowVersion} action={action} onClose={() => setEditing(false)} />}
      {status.dialog}
    </div>
  );
}

/**
 * `/rca/:caseId/actions/:actionId` (P03 D9): one action as a record page — Plan, Completion, Effectiveness and Task as
 * bento cards; My work, notifications, tasks and the action queue open it. An action not on this investigation goes back
 * to the Actions tab.
 */
export function ActionRecordPage() {
  const { rca, basePath } = useCaseWorkspace();
  const { actionId } = useParams();
  const { search } = useLocation();
  const query = useRcaActions(rca.id);
  const action = query.data?.find((item) => item.id === actionId);
  if (query.data && !action) return <Navigate to={`${basePath}/actions${search}`} replace />;
  if (!action) return <DataState state={dataStateOf(query)} error={query.error} onRetry={() => void query.refetch()} />;
  return <ActionRecord key={`${action.id}:${action.rowVersion}`} action={action} />;
}
