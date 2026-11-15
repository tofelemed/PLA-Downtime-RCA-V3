import type { RcaCaseView } from '@/api/v2/types/rca';
import type { RcaCaseReadinessView } from '@/api/v2/types/rca-workflow';
import { CAUSES_ANCHOR } from '../../model/cause-form';
import { workflowMoves } from '../../model/case-workflow';
import type { GateLinks } from '../../model/gate-messages';
import { DecisionFacts } from './decision-facts';
import { GateList } from './gate-list';
import { MoveControls } from './move-controls';
import { ClosureRecordFacts, RuleFacts, type RecordFactKey } from './workflow-facts';

/** The three readings of the Workflow card (page 19 ruling 13): an open investigation, one in closure review, a closed one. */
type WorkflowStage = 'open' | 'review' | 'closed';

const stageOf = (status: string | null): WorkflowStage => {
  if (status === 'Closed') return 'closed';
  return status === 'Closure Review' ? 'review' : 'open';
};

/** The record facts before and after the decision, per stage: the result leads once there is one. */
const LAYOUT: Readonly<Record<WorkflowStage, { before: readonly RecordFactKey[]; after: readonly RecordFactKey[] }>> = {
  open: { before: ['verdict'], after: ['note', 'risk', 'requested', 'approved'] },
  review: { before: ['requested', 'verdict', 'risk', 'note'], after: [] },
  closed: { before: ['approved', 'requested', 'verdict', 'risk', 'note'], after: [] },
};

const gateLinks = (basePath: string): GateLinks => ({
  analysis: `${basePath}/analysis`,
  definition: `${basePath}/definition`,
  causes: `${basePath}/analysis#${CAUSES_ANCHOR}`,
});

const offersMove = (readiness: RcaCaseReadinessView, to: string) => readiness.next.some((move) => move.to === to);

function Gates({ readiness, basePath }: { readiness: RcaCaseReadinessView; basePath: string }) {
  const links = gateLinks(basePath);
  const accepting = offersMove(readiness, 'Monitoring') && readiness.status !== 'Closure Review';
  const closing = offersMove(readiness, 'Closure Review') || offersMove(readiness, 'Closed');
  return (
    <>
      {accepting && <GateList title="Needed to accept the investigation" issues={readiness.investigation.blockers} tone="blocker" testId="investigation-blockers" links={links} />}
      {closing && <GateList title="Needed for closure" issues={readiness.closure.blockers} tone="blocker" testId="closure-blockers" links={links} />}
      <GateList title="Advice (does not block)" issues={readiness.investigation.advice} tone="advice" testId="investigation-advice" links={links} />
    </>
  );
}

/** Who decides when the reader cannot (ruling 15): the approver note in closure review, the reopen rule on a closed case. */
function WhoDecides({ readiness, canWrite }: { readiness: RcaCaseReadinessView; canWrite: boolean }) {
  if (readiness.status === 'Closure Review' && !readiness.approver.canApprove) {
    return (
      <p role="note" className="text-sm text-muted-foreground" data-testid="approver-reason">
        Waiting for an independent manager approver{readiness.approver.reason ? `: you cannot decide (${readiness.approver.reason}).` : '.'}
      </p>
    );
  }
  const mayReopen = canWrite && workflowMoves(readiness).some((move) => move.to === 'Analysis' && (!move.needsApprover || readiness.approver.canApprove));
  if (readiness.status !== 'Closed' || mayReopen) return null;
  return (
    <p role="note" className="text-sm text-muted-foreground" data-testid="reopen-rule">
      Reopening needs an independent manager approver and a reason.
    </p>
  );
}

export interface WorkflowSectionsProps {
  rca: RcaCaseView;
  readiness: RcaCaseReadinessView;
  canWrite: boolean;
  basePath: string;
  /** record facts another part of the screen already states (the approval page's request line, UI review 42.8) */
  omitFacts?: readonly RecordFactKey[];
  /**
   * opt-in, the approval page (UI review 42.11, 42.12): what the decision rests on first as one aligned list, then the
   * reason naming only the moves offered, the buttons last
   */
  forDecision?: boolean;
}

/** The approval page's order: the facts the decision rests on, who decides, then the reason and the buttons. */
function DecisionOrder({ rca, readiness, canWrite, basePath, facts }: Omit<WorkflowSectionsProps, 'omitFacts' | 'forDecision'> & { facts: readonly RecordFactKey[] }) {
  const closing = offersMove(readiness, 'Closure Review') || offersMove(readiness, 'Closed');
  return (
    <div className="space-y-4" data-testid="workflow-panel" data-stage={stageOf(readiness.status)}>
      <DecisionFacts rca={rca} readiness={readiness} facts={facts} links={gateLinks(basePath)} closing={closing} />
      <WhoDecides readiness={readiness} canWrite={canWrite} />
      {canWrite && <MoveControls key={`${rca.id}:${rca.rowVersion}`} readiness={readiness} exactReason />}
    </div>
  );
}

/**
 * The Workflow card's content by state (page 19 rulings 13–15). Open: the verdict, the blockers and advice, the inputs
 * and moves. Closure review: the request record, the frozen verdict, the residual risk, then Approve / Reject or who
 * decides. Closed: the result, then Reopen or who may reopen. The root-cause rule and same-problem events close the card.
 */
export function WorkflowSections({ rca, readiness, canWrite, basePath, omitFacts = [], forDecision = false }: WorkflowSectionsProps) {
  const stage = stageOf(readiness.status);
  const shown = (facts: readonly RecordFactKey[]) => facts.filter((fact) => !omitFacts.includes(fact));
  const [before, after] = [shown(LAYOUT[stage].before), shown(LAYOUT[stage].after)];
  if (forDecision) return <DecisionOrder rca={rca} readiness={readiness} canWrite={canWrite} basePath={basePath} facts={[...before, ...after]} />;
  return (
    <div className="space-y-4" data-testid="workflow-panel" data-stage={stage}>
      <ClosureRecordFacts rca={rca} readiness={readiness} facts={before} testId="workflow-facts" />
      <Gates readiness={readiness} basePath={basePath} />
      <WhoDecides readiness={readiness} canWrite={canWrite} />
      {canWrite && <MoveControls key={`${rca.id}:${rca.rowVersion}`} readiness={readiness} />}
      <ClosureRecordFacts rca={rca} readiness={readiness} facts={after} testId="workflow-record" />
      <RuleFacts readiness={readiness} />
    </div>
  );
}
