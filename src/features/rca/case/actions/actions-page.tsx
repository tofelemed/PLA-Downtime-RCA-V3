import { Navigate, useLocation } from 'react-router-dom';
import { ACTION_FOR_RECOMMENDATION_PARAM, actionIdOfHash, actionPathOf, newActionPathOf } from '../../model/action-anchor';
import { useCaseWorkspace } from '../case-context';
import { ActionsSection } from './actions-section';
import { RecommendationsSection } from './recommendations-section';

/**
 * Where an old address of the Actions tab now leads (P03 D9, D10): `#action-<id>` (My work, notifications, tasks, the
 * action queue before 14 Dec) opens the action's record page, `?recommendation=<id>` opens Add action with it chosen;
 * the query travels with it. Null when the address stays here.
 */
function redirectOf(basePath: string, search: string, hash: string): string | null {
  const actionId = actionIdOfHash(hash);
  if (actionId) return `${actionPathOf(basePath, actionId)}${search}`;
  return new URLSearchParams(search).has(ACTION_FOR_RECOMMENDATION_PARAM) ? `${newActionPathOf(basePath)}${search}` : null;
}

/**
 * `/rca/:caseId/actions` (P03 §10 item 7): the investigation's recommendations, then its actions, each a table whose
 * row opens its record. The recommendation dialog's addresses render this page with the dialog open.
 */
export function ActionsPage() {
  const { basePath } = useCaseWorkspace();
  const { search, hash, state } = useLocation();
  const redirect = redirectOf(basePath, search, hash);
  if (redirect) return <Navigate to={redirect} replace state={state} />;
  return (
    <div className="space-y-4">
      <RecommendationsSection />
      <ActionsSection />
    </div>
  );
}
