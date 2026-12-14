import { useRcaReadiness } from '@/api/v2/queries/rca-cases';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { useCaseWorkspace } from '../case-context';
import { CaseCard } from '../components/case-card';
import { NextStepBody, nextStepBlockers, nextStepTitle } from '../workflow/next-step';
import { WORKFLOW_ANCHOR } from '../workflow/workflow-anchor';
import { nextStepHelp } from './next-step-help';

/** "3 blockers" beside the title while the next move is blocked (the card's one warning). */
function BlockerBadge({ count }: { count: number }) {
  const { number } = useNumberFormat();
  if (count === 0) return null;
  return (
    <StatusBadge tone="warning" icon={toneIcon('warning')} data-testid="next-step-count">
      {`${number(count)} ${count === 1 ? 'blocker' : 'blockers'}`}
    </StatusBadge>
  );
}

/**
 * The Overview's "Next step" card (owner P03 D7): the server's readiness only — the stage line, the blockers of the next
 * move with their fix links, the advice, the coded root-cause rule and the same-problem events. Its "?" holds the depth
 * rules the server sends. `#rca-workflow` lands here. Not shown on a closed investigation.
 */
export function NextStepCard() {
  const { rca } = useCaseWorkspace();
  const readiness = useRcaReadiness(rca.id);
  const data = readiness.data;
  return (
    <CaseCard
      id={WORKFLOW_ANCHOR}
      title={data ? nextStepTitle(data) : 'Next step'}
      status={data && <BlockerBadge count={nextStepBlockers(data)} />}
      help={data ? nextStepHelp(data) : undefined}
      testId="next-step-card"
    >
      <DataState state={dataStateOf(readiness)} error={readiness.error} onRetry={() => readiness.refetch()}>
        {data && <NextStepBody readiness={data} />}
      </DataState>
    </CaseCard>
  );
}
