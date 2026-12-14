import { useNavigate } from 'react-router-dom';
import { useRulesSchema } from '@/api/v2/queries/rules';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { CodesSubLayout } from '../components/codes-layout';
import { RULES_LIST_PATH } from '../model/codes-save-result';
import { RuleStepForm } from './rule-step-form';

/**
 * `/master-data/codes-rules/rules/new` (owner 14 Dec 2026): "Codes & failures › New rule", the parent opening the Rules
 * tab; the rule as a step form for rule authors (Cancel and the success screen lead back).
 */
export function RuleNewPage() {
  const { canViewOperations, canAuthorRules } = useCapabilities();
  const schema = useRulesSchema();
  const navigate = useNavigate();
  return (
    <CodesSubLayout parentTo={RULES_LIST_PATH} title="New rule" alsoAllowed={canViewOperations}>
      {canAuthorRules ? (
        <DataState state={dataStateOf(schema)} error={schema.error} onRetry={() => void schema.refetch()}>
          {schema.data && <RuleStepForm schema={schema.data} rule={null} onClose={() => navigate(RULES_LIST_PATH)} />}
        </DataState>
      ) : (
        <DataState state="no-permission" detail="Master-data administrators and manager approvers write rules." />
      )}
    </CodesSubLayout>
  );
}
