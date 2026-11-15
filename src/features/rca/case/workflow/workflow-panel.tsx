import { useRcaReadiness } from '@/api/v2/queries/rca-cases';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { useCaseWorkspace } from '../case-context';
import { CaseCard } from '../components/case-card';
import { WORKFLOW_ANCHOR } from './workflow-anchor';
import { WORKFLOW_HELP } from './workflow-help';
import type { RecordFactKey } from './workflow-facts';
import { WorkflowSections } from './workflow-sections';

/**
 * The workflow's content without a frame: the server's readiness (loading, error with Retry), then the sections by state.
 * The approval page lays it inside its own "Your decision" card, which already says who asked and when (UI review 42.8).
 */
export function WorkflowContent({ omitFacts, forDecision }: { omitFacts?: readonly RecordFactKey[]; forDecision?: boolean }) {
  const { rca, canWrite, basePath } = useCaseWorkspace();
  const readiness = useRcaReadiness(rca.id);
  return (
    <DataState state={dataStateOf(readiness)} error={readiness.error} onRetry={() => readiness.refetch()}>
      {readiness.data && <WorkflowSections rca={rca} readiness={readiness.data} canWrite={canWrite} basePath={basePath} omitFacts={omitFacts} forDecision={forDecision} />}
    </DataState>
  );
}

/**
 * RCA-01 / SME CA1 workflow of the case: the moves the server offers with their blockers and advice, the effectiveness
 * verdict, the closure request and approval and the same-problem events, ordered by the investigation's state
 * (page 19 ruling 13). The status itself is on the case strip, so the card no longer repeats it.
 */
export function WorkflowPanel() {
  return (
    <CaseCard id={WORKFLOW_ANCHOR} title="Workflow" help={WORKFLOW_HELP}>
      <WorkflowContent />
    </CaseCard>
  );
}
