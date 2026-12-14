import { useRcaReadiness } from '@/api/v2/queries/rca-cases';
import type { RcaCaseView } from '@/api/v2/types/rca';
import type { RcaCaseReadinessView } from '@/api/v2/types/rca-workflow';
import { DataState } from '@/features/ux-kit/data-state';
import { dataStateOf } from '@/features/ux-kit/data-state-of';
import { useCaseWorkspace } from '../case-context';
import { CaseCard } from '../components/case-card';
import { CaseFact, CaseFacts } from '../components/case-facts';
import { RecordFact, type RecordFactKey } from '../workflow/workflow-facts';

type ClosureStage = 'open' | 'review' | 'closed';

const stageOf = (status: string | null): ClosureStage => {
  if (status === 'Closed') return 'closed';
  return status === 'Closure Review' ? 'review' : 'open';
};

/** The closure facts per stage, the result first once there is one (page 19 ruling 13, owner P03 §10 item 15). */
const ORDER: Readonly<Record<ClosureStage, readonly RecordFactKey[]>> = {
  open: ['verdict', 'note', 'risk', 'requested', 'approved'],
  review: ['requested', 'verdict', 'risk', 'note'],
  closed: ['approved', 'requested', 'verdict', 'risk', 'note'],
};

export interface ClosureFactsProps {
  rca: RcaCaseView;
  readiness: RcaCaseReadinessView;
  /** facts another part of the screen already states (the approval page's request line, UI review 42.8) */
  omit?: readonly RecordFactKey[];
}

/**
 * The closure and effectiveness record: the verdict (so far, or frozen at the request), who requested and approved the
 * closure (self-decided marked), the residual risk with its run-hour note and the last workflow note. An open
 * investigation says "Closure: Not requested" until it is.
 */
export function ClosureFacts({ rca, readiness, omit = [] }: ClosureFactsProps) {
  const stage = stageOf(readiness.status);
  const facts = ORDER[stage].filter((fact) => !omit.includes(fact));
  if (stage !== 'open' && facts.length === 0) return null;
  return (
    <CaseFacts testId="closure-facts">
      {facts.map((fact) => (
        <RecordFact key={fact} fact={fact} rca={rca} readiness={readiness} />
      ))}
      {stage === 'open' && !rca.closureRequestedBy && (
        <CaseFact label="Closure" testId="closure-not-requested">
          <span className="text-muted-foreground">Not requested</span>
        </CaseFact>
      )}
    </CaseFacts>
  );
}

/** The Overview's "Closure & effectiveness" card, fed by the server's readiness; the first card on a closed investigation. */
export function ClosureCard({ id }: { id?: string }) {
  const { rca } = useCaseWorkspace();
  const readiness = useRcaReadiness(rca.id);
  return (
    <CaseCard title="Closure & effectiveness" id={id} testId="closure-card">
      <DataState state={dataStateOf(readiness)} error={readiness.error} onRetry={() => readiness.refetch()}>
        {readiness.data && <ClosureFacts rca={rca} readiness={readiness.data} />}
      </DataState>
    </CaseCard>
  );
}
