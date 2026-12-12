import { useState } from 'react';
import type { RcaCaseReadinessView } from '@/api/v2/types/rca-workflow';
import { Button } from '@/features/ux-kit/controls/button';
import { Textarea } from '@/components/ui/textarea';
import { ConfirmDialog } from '@/features/ux-kit/confirm-dialog';
import { DisabledReason } from '@/features/ux-kit/disabled-reason';
import { FormField } from '@/features/ux-kit/form-field';
import { RcaErrorAlert } from '../../components/rca-error-alert';
import { blockersOf, moveBlockedReason, moveConfirmation, notePurposeOf, statusSlug, transitionBody, workflowMoves, type WorkflowMove } from '../../model/case-workflow';
import { useCaseTransition } from './use-case-transition';
import { REASON_HINT, REASON_LABEL, reasonWordsFor, RESIDUAL_RISK_HINT } from './workflow-help';

interface TextFieldProps {
  id: string;
  label: string;
  /** what the field is for, one line under it (page 19 ruling 9: was an ⓘ beside the label) */
  hint: string;
  value: string;
  onChange: (value: string) => void;
}

/** A workflow input: label, textarea, hint. It never turns red: a move it is missing stays disabled and says why. */
function TextField({ id, label, hint, value, onChange }: TextFieldProps) {
  return (
    <FormField id={id} label={label} hint={hint}>
      <Textarea id={id} rows={3} value={value} maxLength={4000} onChange={(e) => onChange(e.target.value)} />
    </FormField>
  );
}

interface MoveButtonProps {
  move: WorkflowMove;
  /** why it cannot be made yet (ruling 14), or null */
  reason: string | null;
  pending: boolean;
  onRequest: (move: WorkflowMove) => void;
}

/** One move with its disabled reason beside it, tied to the button for assistive technology. */
function MoveButton({ move, reason, pending, onRequest }: MoveButtonProps) {
  const testId = `workflow-move-${statusSlug(move.to)}`;
  const reasonId = `${testId}-reason`;
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <Button variant={move.needsNote ? 'outline' : 'default'} disabled={pending || reason !== null} aria-describedby={reason ? reasonId : undefined} onClick={() => onRequest(move)} data-testid={testId}>
        {move.label}
      </Button>
      <DisabledReason id={reasonId} reason={reason} />
    </div>
  );
}

/** The reason field's words: page 19's own for every such move, or (opt-in) only the moves offered (UI review 42.11). */
const reasonWords = (moves: readonly WorkflowMove[], exact: boolean) => (exact ? reasonWordsFor(moves.map(notePurposeOf)) : { label: REASON_LABEL, hint: REASON_HINT });

/**
 * The moves the server offers from the current status. Approval, rejection and reopening are offered only
 * to an independent manager approver (`approver.canApprove`); the server refuses anyone else anyway. `exactReason`
 * (the approval page) names only the offered moves in the reason field's label and hint.
 */
export function MoveControls({ readiness, exactReason = false }: { readiness: RcaCaseReadinessView; exactReason?: boolean }) {
  const transition = useCaseTransition();
  const [note, setNote] = useState('');
  const [residualRisk, setResidualRisk] = useState('');
  const [confirming, setConfirming] = useState<WorkflowMove | null>(null);
  const moves = workflowMoves(readiness).filter((move) => !move.needsApprover || readiness.approver.canApprove);
  if (moves.length === 0) return null;
  const input = { note, residualRisk };
  // the panel remounts these controls with the new row version after a move, which clears the inputs
  const run = (move: WorkflowMove) => void transition.move(transitionBody(move, input)).catch(() => null);
  const request = (move: WorkflowMove) => (moveConfirmation(move, readiness.status) ? setConfirming(move) : run(move));
  const confirmation = confirming ? moveConfirmation(confirming, readiness.status) : null;
  const noteMoves = moves.filter((move) => move.needsNote);
  const reason = reasonWords(noteMoves, exactReason);
  return (
    <div className="space-y-3" data-testid="workflow-moves">
      {moves.some((move) => move.needsResidualRisk) && (
        <TextField id="workflow-residual-risk" label="Residual risk (for the closure request)" hint={RESIDUAL_RISK_HINT} value={residualRisk} onChange={setResidualRisk} />
      )}
      {noteMoves.length > 0 && <TextField id="workflow-note" label={reason.label} hint={reason.hint} value={note} onChange={setNote} />}
      <div className="flex flex-wrap gap-x-4 gap-y-2">
        {moves.map((move) => (
          <MoveButton key={move.to} move={move} reason={moveBlockedReason(move, blockersOf(move, readiness, residualRisk), input)} pending={transition.isPending} onRequest={request} />
        ))}
      </div>
      {transition.error ? <RcaErrorAlert error={transition.error} /> : null}
      {confirming && confirmation && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setConfirming(null)}
          title={confirmation.title}
          description={confirmation.description}
          confirmLabel={confirmation.confirmLabel}
          onConfirm={() => run(confirming)}
        />
      )}
    </div>
  );
}
