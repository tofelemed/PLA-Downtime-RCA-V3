import { useRulesSchema } from '@/api/v2/queries/rules';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { useCurrentUserId } from '@/features/auth/use-current-user-id';
import { MasterDataLayout } from '@/features/master-data/components/master-data-layout';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { RuleDefinitionCard } from './rule-definition-card';

/**
 * `/master-data/codes-rules/rules/new` (page 50 ruling 30): the title "New rule" and no band (nothing exists yet); the
 * builder card, its ⓘ sentence in the card help; saving ends in the result dialog, Cancel returns to the list.
 */
export function RuleNewPage() {
  const { canViewOperations } = useCapabilities();
  const schema = useRulesSchema();
  const currentUserId = useCurrentUserId();
  return (
    <MasterDataLayout title="New rule" eyebrow="Configuration" alsoAllowed={canViewOperations}>
      <DataState state={dataStateOf(schema)} error={schema.error} onRetry={() => void schema.refetch()}>
        {schema.data && <RuleDefinitionCard schema={schema.data} rule={null} currentUserId={currentUserId} />}
      </DataState>
    </MasterDataLayout>
  );
}
