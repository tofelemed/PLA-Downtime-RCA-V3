import { Link, useLocation } from 'react-router-dom';
import type { RcaCaseReadinessView } from '@/api/v2/types/rca-workflow';
import { LINK_CLASS } from '@/features/ux-kit/link-class';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { CAUSES_ANCHOR } from '../../model/cause-form';
import { approverReasonText, blockersOf, moveName, nextMoveOf, type WorkflowMove } from '../../model/case-workflow';
import type { GateLinks } from '../../model/gate-messages';
import { useCaseWorkspace } from '../case-context';
import { StageLine } from '../overview/stage-line';
import { IssueRow, NextStepRow } from './next-step-rows';

/** Where each blocker is fixed in this investigation (Analysis tools, Edit problem, Causes, Actions, Evidence). */
export const gateLinksOf = (basePath: string, search = ''): GateLinks => ({
  analysis: `${basePath}/analysis`,
  definition: `${basePath}/definition${search}`,
  causes: `${basePath}/analysis#${CAUSES_ANCHOR}`,
  actions: `${basePath}/actions${search}`,
  evidence: `${basePath}/evidence/new`,
});

/** The server's blockers of the next move; "Nothing blocks this move" when it has none. */
function MoveBlockers({ move, readiness, links }: { move: WorkflowMove; readiness: RcaCaseReadinessView; links: GateLinks }) {
  const blockers = blockersOf(move, readiness, '');
  if (blockers.length === 0) return <NextStepRow kind="met" testId="next-step-clear">Nothing blocks this move</NextStepRow>;
  return (
    <>
      {blockers.map((issue, index) => (
        <IssueRow key={`${issue.code}-${issue.field}-${index}`} issue={issue} kind="blocker" links={links} dialog={move.needsResidualRisk ? moveName(move) : undefined} />
      ))}
    </>
  );
}

/** Closure review: whether the reader may decide, in the server's words (I13, R4). */
function Independence({ readiness }: { readiness: RcaCaseReadinessView }) {
  if (readiness.status !== 'Closure Review') return null;
  if (readiness.approver.canApprove) return <NextStepRow kind="met" testId="next-step-approver">You can decide: you are independent of the investigation</NextStepRow>;
  return <NextStepRow kind="fact" testId="next-step-approver">{approverReasonText(readiness.approver.reason)}</NextStepRow>;
}

/** The coded root-cause rule (on coded investigations) and the same-problem events, as the card's last rows. */
function RuleRows({ readiness }: { readiness: RcaCaseReadinessView }) {
  const { basePath } = useCaseWorkspace();
  const { search, state } = useLocation();
  const { number } = useNumberFormat();
  const rule = readiness.closure.rootCauseRule;
  const linked = readiness.linkedRecurrences;
  return (
    <>
      {rule?.coded && (
        <NextStepRow kind={rule.codedRootCauses > 0 ? 'met' : 'fact'} value={number(rule.codedRootCauses)} testId="workflow-coded-root-causes">
          Coded root causes
        </NextStepRow>
      )}
      <NextStepRow
        kind="fact"
        testId="workflow-recurrences"
        value={linked === 0 ? 'none' : <Link to={`${basePath}/evidence${search}#links`} state={state} className={LINK_CLASS}>{number(linked)}</Link>}
      >
        Same-problem events linked by the triggers since opening
      </NextStepRow>
    </>
  );
}

/**
 * What the investigation needs next, from the server's readiness only (owner P03 D7; rca-sme I10, I20): the stage line,
 * the blockers of the next move with their fix links, the advice, who may decide a closure, the coded root-cause rule and
 * the same-problem events. Nothing is worked out in the browser. Unframed: Overview frames it as "Next step", the approval
 * page lays it inside "Your decision".
 */
export function NextStepBody({ readiness, stages = true }: { readiness: RcaCaseReadinessView; stages?: boolean }) {
  const { basePath } = useCaseWorkspace();
  const { search } = useLocation();
  const links = gateLinksOf(basePath, search);
  const move = nextMoveOf(readiness);
  return (
    <div className="space-y-2" data-testid="next-step" data-stage={readiness.status}>
      {stages && <StageLine status={readiness.status} />}
      <ul className="divide-y" aria-label="What the next move needs">
        {move && <MoveBlockers move={move} readiness={readiness} links={links} />}
        <Independence readiness={readiness} />
        {readiness.investigation.advice.map((issue, index) => (
          <IssueRow key={`${issue.code}-${issue.field}-${index}`} issue={issue} kind="advice" links={links} />
        ))}
        <RuleRows readiness={readiness} />
      </ul>
    </div>
  );
}

/** "Next step · Request closure" (the move's name), or "Next step" when the server offers no move forward. */
export function nextStepTitle(readiness: RcaCaseReadinessView): string {
  const move = nextMoveOf(readiness);
  return move ? `Next step · ${moveName(move)}` : 'Next step';
}

/** How many blockers the next move has (the card's badge); 0 without a move. */
export function nextStepBlockers(readiness: RcaCaseReadinessView): number {
  const move = nextMoveOf(readiness);
  return move ? blockersOf(move, readiness, '').length : 0;
}
