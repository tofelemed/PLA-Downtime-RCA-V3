import { useState } from 'react';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/features/ux-kit/controls/button';
import { DialogShell } from '@/features/ux-kit/controls/dialog-shell';
import { FormField } from '@/features/ux-kit/form-field';
import { RcaErrorAlert } from '../../components/rca-error-alert';
import { moveConfirmation, moveDialogOf, moveName, notePurposeOf, statusSlug, transitionBody, type WorkflowMove } from '../../model/case-workflow';
import { useCaseTransition } from './use-case-transition';

export interface MoveDialogProps {
  move: WorkflowMove;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface TextProps {
  id: string;
  label: string;
  required: boolean;
  value: string;
  onChange: (value: string) => void;
}

function TextField({ id, label, required, value, onChange }: TextProps) {
  return (
    <FormField id={id} label={label} required={required}>
      <Textarea id={id} rows={3} value={value} maxLength={4000} onChange={(e) => onChange(e.target.value)} />
    </FormField>
  );
}

/** The dialog's title: the confirmation's ("Request closure?") or the move's name as a question ("Back to analysis?"). */
const titleOf = (move: WorkflowMove) => moveConfirmation(move, move.from)?.title ?? `${moveName(move)}?`;

/** The required field's words: the residual risk of a closure request, else the reason the move is for. */
const requiredLabel = (move: WorkflowMove) => (move.needsResidualRisk ? 'Residual risk' : `Reason ${notePurposeOf(move)}`);

/**
 * A workflow move that needs words (owner P03 D6): the reason of a move back, a rejection or a reopening; the residual risk
 * of a closure request; or the confirmation of an accept or an approval — each with an optional note, as the former
 * always-open text box allowed. Same transition, payload and If-Match as before; a refusal stays in the dialog.
 */
export function MoveDialog({ move, open, onOpenChange }: MoveDialogProps) {
  const transition = useCaseTransition();
  const [note, setNote] = useState('');
  const [residualRisk, setResidualRisk] = useState('');
  const kind = moveDialogOf(move);
  const needed = kind === 'reason' ? note : kind === 'residualRisk' ? residualRisk : 'none';
  const close = (next: boolean) => {
    if (!next) transition.reset();
    onOpenChange(next);
  };
  const submit = () => void transition.move(transitionBody(move, { note, residualRisk })).then(() => close(false), () => null);
  const slug = statusSlug(move.to);
  const footer = (
    <>
      <Button variant="secondary" onClick={() => close(false)}>Cancel</Button>
      <Button disabled={needed.trim() === '' || transition.isPending} onClick={submit} data-testid={`workflow-confirm-${slug}`}>
        {moveName(move)}
      </Button>
    </>
  );
  return (
    <DialogShell open={open} onOpenChange={close} title={titleOf(move)} footer={footer} testId={`workflow-dialog-${slug}`}>
      <div className="space-y-3">
        {moveConfirmation(move, move.from) && <p className="text-sm">{moveConfirmation(move, move.from)?.description}</p>}
        {kind === 'residualRisk' && <TextField id="workflow-residual-risk" label={requiredLabel(move)} required value={residualRisk} onChange={setResidualRisk} />}
        <TextField id="workflow-note" label={kind === 'reason' ? requiredLabel(move) : 'Note'} required={kind === 'reason'} value={note} onChange={setNote} />
        {transition.error ? <RcaErrorAlert error={transition.error} /> : null}
      </div>
    </DialogShell>
  );
}
