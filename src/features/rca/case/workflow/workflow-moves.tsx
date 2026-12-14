import { useId, useState } from 'react';
import { useRcaReadiness } from '@/api/v2/queries/rca-cases';
import type { RcaCaseReadinessView } from '@/api/v2/types/rca-workflow';
import { Button } from '@/features/ux-kit/controls/button';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { RcaErrorAlert } from '../../components/rca-error-alert';
import { isForwardMove, moveDialogOf, moveDisabledReason, statusSlug, transitionBody, workflowMoves, type WorkflowMove } from '../../model/case-workflow';
import { gateMessage } from '../../model/gate-messages';
import { useCaseWorkspace } from '../case-context';
import { MoveDialog } from './move-dialog';
import { useCaseTransition } from './use-case-transition';

/** The blocker's words only (the fix links are on Overview › Next step). */
const issueText = (basePath: string) => (issue: Parameters<typeof gateMessage>[0]) =>
  gateMessage(issue, { analysis: `${basePath}/analysis`, definition: `${basePath}/definition`, causes: `${basePath}/analysis` }).text;

interface MoveButtonProps {
  move: WorkflowMove;
  reason: string | null;
  pending: boolean;
  onRun: (move: WorkflowMove) => void;
}

/** One move: primary when it goes forward, grey when it goes back or rejects, and Reopen… grey (owner 15 Dec: a closed case has no next step); a blocked one says why on hover. */
function MoveButton({ move, reason, pending, onRun }: MoveButtonProps) {
  const [open, setOpen] = useState(false);
  const reasonId = useId();
  const testId = `workflow-move-${statusSlug(move.to)}`;
  const dialog = moveDialogOf(move);
  return (
    <>
      <Button
        variant={isForwardMove(move) && move.from !== 'Closed' ? 'default' : 'secondary'}
        disabled={pending || reason !== null}
        aria-describedby={reason ? reasonId : undefined}
        onClick={() => (dialog ? setOpen(true) : onRun(move))}
        data-testid={testId}
      >
        {move.label}
      </Button>
      <DisabledReason id={reasonId} reason={reason} />
      {dialog && open && <MoveDialog move={move} open={open} onOpenChange={setOpen} />}
    </>
  );
}

/** Back and reject first (grey), the move forward last (primary), as the period page's header actions. */
const ordered = (moves: readonly WorkflowMove[]) => [...moves.filter((move) => !isForwardMove(move)), ...moves.filter(isForwardMove)];

/**
 * The moves the server offers from the current status, for RCA writers, as the header's actions (owner P03 D6): a move that
 * needs words opens its dialog, the others run at once (Start the investigation, Move to analysis). An approver move stays
 * visible to a writer who cannot decide, disabled with the server's independence reason (R4). Same transitions,
 * payloads, confirmations and two-person rule as the former Workflow card.
 */
export function MoveButtons({ readiness }: { readiness: RcaCaseReadinessView }) {
  const { basePath } = useCaseWorkspace();
  const transition = useCaseTransition();
  const run = (move: WorkflowMove) => void transition.move(transitionBody(move, { note: '', residualRisk: '' })).catch(() => null);
  const moves = ordered(workflowMoves(readiness));
  return (
    <>
      {moves.map((move) => (
        <MoveButton key={move.to} move={move} reason={moveDisabledReason(move, readiness, issueText(basePath))} pending={transition.isPending} onRun={run} />
      ))}
      {transition.error ? (
        <div className="basis-full" data-testid="workflow-move-error">
          <RcaErrorAlert error={transition.error} />
        </div>
      ) : null}
    </>
  );
}

/** The header's workflow moves of the open investigation: nothing for readers or while the server's readiness loads. */
export function WorkflowMoves() {
  const { rca, canWrite } = useCaseWorkspace();
  const readiness = useRcaReadiness(canWrite ? rca.id : null);
  if (!canWrite || !readiness.data) return null;
  return <MoveButtons key={`${rca.id}:${rca.rowVersion}`} readiness={readiness.data} />;
}
