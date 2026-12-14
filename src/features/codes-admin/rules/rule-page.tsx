import { useLocation, useParams } from 'react-router-dom';
import { useRule, useRulesSchema } from '@/api/v2/queries/rules';
import type { RuleView } from '@/api/v2/types/rules';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useCurrentUserId } from '@/features/auth/use-current-user-id';
import type { ViewMode } from '@/features/pla-analytics/model/view-modes';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { CodesSubLayout } from '../components/codes-layout';
import { RULES_LIST_PATH } from '../model/codes-save-result';
import { RuleDetail, type RuleViewKey } from './rule-detail';
import { RuleStateBadges } from './rule-kind-badges';
import { RulePageActions } from './rule-page-actions';

/** Builder · Simulation · Versions (`?tab=`), in work order: define → try → history (page 50 ruling 26). */
const VIEWS: readonly ViewMode[] = [
  { value: 'builder', label: 'Builder' },
  { value: 'simulation', label: 'Simulation' },
  { value: 'versions', label: 'Versions' },
];

function useCurrentView(): RuleViewKey {
  const asked = new URLSearchParams(useLocation().search).get('tab');
  return VIEWS[Math.max(0, VIEWS.findIndex((mode) => mode.value === asked))].value as RuleViewKey;
}

function headerOf(rule: RuleView | undefined, view: RuleViewKey, currentUserId: string | null) {
  if (!rule) return { title: 'Rule', titleAside: undefined, actions: undefined };
  return {
    title: rule.name,
    titleAside: <RuleStateBadges rule={rule} />,
    actions: <RulePageActions rule={rule} views={VIEWS} view={view} currentUserId={currentUserId} />,
  };
}

/**
 * `/master-data/codes-rules/rules/:ruleId` (owner 14 Dec 2026): "Codes & failures › <rule>" with its state, the views
 * (Builder · Simulation · Versions) and the rule's actions top right; the codes page's own admission.
 */
export function RulePage() {
  const { ruleId } = useParams();
  const { canViewOperations } = useCapabilities();
  const schema = useRulesSchema();
  const rule = useRule(ruleId ?? null);
  const currentUserId = useCurrentUserId();
  const view = useCurrentView();
  const failed = schema.isError ? schema : rule;
  const header = headerOf(rule.data, view, currentUserId);
  return (
    <CodesSubLayout parentTo={RULES_LIST_PATH} {...header} alsoAllowed={canViewOperations} tabTitle={rule.data ? `${rule.data.name} · Rule` : 'Rule'}>
      {schema.data && rule.data ? (
        <RuleDetail rule={rule.data} schema={schema.data} view={view} currentUserId={currentUserId} />
      ) : (
        <DataState state={dataStateOf(failed.isError ? failed : { isLoading: true, isError: false, error: null })} error={failed.error} onRetry={() => void failed.refetch()} />
      )}
    </CodesSubLayout>
  );
}
