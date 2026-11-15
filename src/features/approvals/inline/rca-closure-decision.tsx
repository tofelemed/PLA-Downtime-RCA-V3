import { useMemo } from 'react';
import { useRcaCase } from '@/api/v2/queries/rca-cases';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { CaseWorkspaceContext } from '@/features/rca/case/case-context';
import { workspaceOf } from '@/features/rca/case/workspace-of';
import type { RecordFactKey } from '@/features/rca/case/workflow/workflow-facts';
import { WorkflowContent } from '@/features/rca/case/workflow/workflow-panel';
import { normalizeCase } from '@/features/rca/model/normalize-case';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import type { InlineFormProps } from './inline-form-props';
import { useDecidedWhen } from './use-decided-when';

const CLOSURE_REVIEW = 'Closure Review';
/**
 * Facts the approval page states elsewhere, each once: who asked and when on the request line (UI review 42.8); the
 * frozen verdict, the residual risk and the closure note in What changes (42.10, owner D28).
 */
const SHOWN_ELSEWHERE: readonly RecordFactKey[] = ['requested', 'verdict', 'risk', 'note'];

/**
 * RCA closure approval on the approval page: the workspace's workflow content laid inside "Your decision", unframed and
 * with that card's one help (UI review 42.8, D10). What the decision rests on comes first as one aligned list — the
 * root-cause rule, the same-problem events, the advice and any closure blockers (42.12) — then the independent-approver
 * rule from the server's readiness, the reason naming the move offered (42.11), and reject / approve the closure last.
 */
export function RcaClosureDecision({ item, onDecided }: InlineFormProps) {
  const { canWriteRca } = useCapabilities();
  const query = useRcaCase(item.id);
  const rca = query.data;
  const value = useMemo(() => (rca ? workspaceOf(normalizeCase(rca), canWriteRca) : null), [rca, canWriteRca]);
  const status = value?.rca.status;
  useDecidedWhen(status === undefined ? undefined : status === CLOSURE_REVIEW, status === 'Closed' ? 'Closure approved' : 'Closure returned to the investigation', onDecided);
  return (
    <DataState state={dataStateOf(query)} error={query.error} onRetry={() => void query.refetch()}>
      {value && (
        <CaseWorkspaceContext.Provider value={value}>
          <div data-testid="inline-rca-closure">
            <WorkflowContent omitFacts={SHOWN_ELSEWHERE} forDecision />
          </div>
        </CaseWorkspaceContext.Provider>
      )}
    </DataState>
  );
}
