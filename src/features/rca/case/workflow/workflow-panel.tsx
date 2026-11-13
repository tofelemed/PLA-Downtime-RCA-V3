import { useRcaReadiness } from '@/api/v2/queries/rca-cases';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { useCaseWorkspace } from '../case-context';
import { CaseCard } from '../components/case-card';
import { WORKFLOW_ANCHOR } from './workflow-anchor';
import { WORKFLOW_HELP } from './workflow-help';
import { WorkflowSections } from './workflow-sections';

/**
 * RCA-01 / SME CA1 workflow of the case: the moves the server offers with their blockers and advice, the effectiveness
 * verdict, the closure request and approval and the same-problem events, ordered by the investigation's state
 * (page 19 ruling 13). The status itself is on the case strip, so the card no longer repeats it.
 */
export function WorkflowPanel() {
  const { rca, canWrite, basePath } = useCaseWorkspace();
  const readiness = useRcaReadiness(rca.id);
  return (
    <CaseCard id={WORKFLOW_ANCHOR} title="Workflow" help={WORKFLOW_HELP}>
      <DataState state={dataStateOf(readiness)} error={readiness.error} onRetry={() => readiness.refetch()}>
        {readiness.data && <WorkflowSections rca={rca} readiness={readiness.data} canWrite={canWrite} basePath={basePath} />}
      </DataState>
    </CaseCard>
  );
}
