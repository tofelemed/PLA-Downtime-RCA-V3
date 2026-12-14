import { useMemo } from 'react';
import { useRcaCase, useRcaReadiness } from '@/api/v2/queries/rca-cases';
import type { RcaCaseView } from '@/api/v2/types/rca';
import { useCapabilities } from '@/features/auth/use-capabilities';
import { CaseWorkspaceContext } from '@/features/rca/case/case-context';
import { ClosureFacts } from '@/features/rca/case/overview/closure-card';
import { workspaceOf } from '@/features/rca/case/workspace-of';
import { NextStepBody } from '@/features/rca/case/workflow/next-step';
import type { RecordFactKey } from '@/features/rca/case/workflow/workflow-facts';
import { MoveButtons } from '@/features/rca/case/workflow/workflow-moves';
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

/** Next step, the closure facts not stated elsewhere, then Reject the closure… (grey) and Approve the closure… (primary). */
function Decision({ rca, canWrite }: { rca: RcaCaseView; canWrite: boolean }) {
  const readiness = useRcaReadiness(rca.id);
  return (
    <DataState state={dataStateOf(readiness)} error={readiness.error} onRetry={() => void readiness.refetch()}>
      {readiness.data && (
        <div className="space-y-4" data-testid="workflow-panel" data-stage="review">
          <NextStepBody readiness={readiness.data} stages={false} />
          <ClosureFacts rca={rca} readiness={readiness.data} omit={SHOWN_ELSEWHERE} />
          {canWrite && (
            <div className="flex flex-wrap items-center justify-end gap-2" data-testid="decision-moves">
              <MoveButtons key={`${rca.id}:${rca.rowVersion}`} readiness={readiness.data} />
            </div>
          )}
        </div>
      )}
    </DataState>
  );
}

/**
 * RCA closure approval on the approval page (owner P03 §10 item 17): the same composition as the investigation's Overview,
 * laid inside "Your decision" — the server's Next step (blockers, advice, who may decide, the root-cause rule and the
 * same-problem events), the closure facts and the header's move buttons with their dialogs. Same transitions, payloads
 * and two-person rule.
 */
export function RcaClosureDecision({ item, onDecided }: InlineFormProps) {
  const { canWriteRca } = useCapabilities();
  const query = useRcaCase(item.id);
  const rca = query.data;
  const value = useMemo(() => (rca ? workspaceOf(normalizeCase(rca), canWriteRca) : null), [rca, canWriteRca]);
  const status = value?.rca.status;
  useDecidedWhen(status === undefined ? undefined : status === CLOSURE_REVIEW, status === 'Closed' ? 'Closure approved' : 'Closure rejected', onDecided);
  return (
    <DataState state={dataStateOf(query)} error={query.error} onRetry={() => void query.refetch()}>
      {value && (
        <CaseWorkspaceContext.Provider value={value}>
          <div data-testid="inline-rca-closure">
            <Decision rca={value.rca} canWrite={value.canWrite} />
          </div>
        </CaseWorkspaceContext.Provider>
      )}
    </DataState>
  );
}
