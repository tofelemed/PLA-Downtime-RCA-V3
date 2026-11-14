import { useParams } from 'react-router-dom';
import { useRule, useRulesSchema } from '@/api/v2/queries/rules';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useCurrentUserId } from '@/features/auth/use-current-user-id';
import { MasterDataLayout } from '@/features/master-data/components/master-data-layout';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { RuleDetail } from './rule-detail';

/**
 * `/master-data/codes-rules/rules/:ruleId` (page 50 rulings 1, 3, 25): the eyebrow and the title "Rule", the codes
 * page's own admission, then the rule with its band, builder, simulation and versions.
 */
export function RulePage() {
  const { ruleId } = useParams();
  const { canViewOperations } = useCapabilities();
  const schema = useRulesSchema();
  const rule = useRule(ruleId ?? null);
  const currentUserId = useCurrentUserId();
  const failed = schema.isError ? schema : rule;
  return (
    <MasterDataLayout title="Rule" eyebrow="Configuration" alsoAllowed={canViewOperations} tabTitle={rule.data ? `${rule.data.name} · Rule` : 'Rule'}>
      {schema.data && rule.data ? (
        <RuleDetail rule={rule.data} schema={schema.data} currentUserId={currentUserId} />
      ) : (
        <DataState state={dataStateOf(failed.isError ? failed : { isLoading: true, isError: false, error: null })} error={failed.error} onRetry={() => void failed.refetch()} />
      )}
    </MasterDataLayout>
  );
}
