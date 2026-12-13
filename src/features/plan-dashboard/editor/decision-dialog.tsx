import type { ManualKind } from '@/api/v2/types/reconciliation';
import { Button } from '@/features/ux-kit/controls/button';
import { DialogShell } from '@/features/ux-kit/controls/dialog-shell';
import { Input } from '@/features/ux-kit/controls/input';
import { DecimalInput } from '@/features/ux-kit/decimal-input';
import { RequiredMarker } from '@/features/ux-kit/form-field';
import { DRAFT_ACTION_LABELS } from '@/features/ux-kit/labels';
import { Quantity } from '@/features/ux-kit/quantity';
import { KIND_LABELS } from '../model/display';
import { decisionProblems, type CandidateDecision } from '../model/draft-lines';
import type { LossLineRow } from './loss-line-rows';

const REPLACE_KINDS: ManualKind[] = ['availability', 'performance', 'quality', 'bridge'];
const SELECT = 'h-8 w-full rounded-md border border-input bg-background px-2 text-[13px] max-md:h-10';

export interface DecisionDialogProps {
  row: Extract<LossLineRow, { type: 'candidate' }> | null;
  onPatch: (fields: Partial<CandidateDecision>) => void;
  /** keep the decision in the draft (saved with "Save lines") */
  onApply: () => void;
  /** back to the decision the row had before */
  onCancel: () => void;
}

/**
 * Adjust / Replace / Reject of a candidate (owner P02 D13) in a small dialog with the fields it needs — the quantity
 * (adjust, replace), the replacement kind and the reason — and the same draft decision as before; nothing is sent until
 * "Save lines". Cancel puts the row's earlier decision back.
 */
export function DecisionDialog({ row, onPatch, onApply, onCancel }: DecisionDialogProps) {
  const decision = row?.decision ?? null;
  const problems = decision ? decisionProblems(decision) : [];
  const action = decision?.action;
  return (
    <DialogShell
      open={row !== null && decision !== null}
      onOpenChange={(open) => !open && onCancel()}
      title={action ? `${DRAFT_ACTION_LABELS[action]} the line` : 'Decision'}
      subtitle={row ? <>{KIND_LABELS[row.candidate.kind] ?? row.candidate.kind} · <Quantity value={row.candidate.quantity} uom={row.uom} /></> : undefined}
      testId="decision-dialog"
      footer={
        <>
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button data-testid="decision-apply" disabled={problems.length > 0} onClick={onApply}>
            Apply
          </Button>
        </>
      }
    >
      {decision && (
        <div className="grid gap-3 text-sm">
          {(action === 'adjust' || action === 'replace') && (
            <label className="space-y-1">
              <span>Quantity{row?.uom ? ` (${row.uom})` : ''}<RequiredMarker /></span>
              <DecimalInput aria-label="Quantity" value={decision.quantity ?? null} onChange={(q) => onPatch({ quantity: q ?? undefined })} />
            </label>
          )}
          {action === 'replace' && (
            <label className="space-y-1">
              <span>Loss kind<RequiredMarker /></span>
              <select aria-label="Replacement kind" className={SELECT} value={decision.kind ?? ''} onChange={(e) => onPatch({ kind: (e.target.value || undefined) as ManualKind | undefined })}>
                <option value="">Kind…</option>
                {REPLACE_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {KIND_LABELS[k]}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="space-y-1">
            <span>Reason<RequiredMarker /></span>
            <Input aria-label="Reason" required value={decision.reason ?? ''} onChange={(e) => onPatch({ reason: e.target.value })} />
          </label>
          {problems.length > 0 && <p className="text-xs text-muted-foreground" data-testid="decision-problems">{problems.join(' ')}</p>}
        </div>
      )}
    </DialogShell>
  );
}
