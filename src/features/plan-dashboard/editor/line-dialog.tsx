import type { ReconciliationView } from '@/api/v2/types/reconciliation';
import { EventRcaChip } from '@/features/rca/components/event-rca-chip';
import { Button } from '@/features/ux-kit/controls/button';
import { DialogShell } from '@/features/ux-kit/controls/dialog-shell';
import { lossBasisLabel } from '@/features/ux-kit/labels';
import { Quantity } from '@/features/ux-kit/quantity';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { effectiveDiffers } from '../model/candidate-derivation';
import { KIND_LABELS } from '../model/display';
import { eventRcaById } from '../model/event-rca';
import { CandidateDerivation } from './candidate-derivation';
import { EventLink } from './event-link';
import { LineCodes } from './line-codes';
import type { LossLineRow } from './loss-line-rows';

type CandidateRow = Extract<LossLineRow, { type: 'candidate' }>;
type ManualRow = Extract<LossLineRow, { type: 'manual' }>;

/** "How was this calculated?": the stored inputs of the candidate, what it counts as and its codes (the server's). */
function CandidateBody({ row, timezone }: { row: CandidateRow; timezone: string }) {
  const { candidate, saved, uom } = row;
  return (
    <div className="space-y-3 text-sm">
      <p className="text-muted-foreground">{candidate.basis === 'declared' ? 'Declared' : `Automatic (${lossBasisLabel(candidate.basis).toLowerCase()})`}</p>
      {effectiveDiffers(candidate) && (
        <p data-testid="candidate-effective">
          Counts as <Quantity value={candidate.effectiveQuantity} uom={uom} />
        </p>
      )}
      <LineCodes reasonCodeId={saved?.reasonCodeId ?? candidate.reasonCodeId} impactCodeId={saved?.impactCodeId ?? candidate.impactCodeId} showImpact flagUncoded={candidate.causeEventId !== null} />
      {candidate.derivation ? <CandidateDerivation derivation={candidate.derivation} uom={uom} timezone={timezone} open /> : <p className="text-muted-foreground">No stored calculation inputs for this line.</p>}
    </div>
  );
}

/** A manual line: its evidence (events with their investigation, or why there is none), its codes and its reason text. */
function ManualBody({ row, view }: { row: ManualRow; view: ReconciliationView }) {
  const { number } = useNumberFormat();
  const rca = eventRcaById(view);
  const { line } = row;
  return (
    <div className="space-y-3 text-sm" data-testid="manual-line">
      {line.eventIds.length > 0 ? (
        <ul className="space-y-1" data-testid="manual-line-events">
          {line.eventIds.map((eventId, index) => (
            <li key={eventId} className="flex items-center gap-2">
              <EventLink eventId={eventId}>Event {number(index + 1)}</EventLink>
              {rca.has(eventId) && <EventRcaChip rcaState={rca.get(eventId)?.state} caseId={rca.get(eventId)?.caseId} />}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground">{line.missingEvent ? (line.missingCode ? 'No event · reason code missing' : 'No event (cause without an event)') : 'No evidence'}</p>
      )}
      <LineCodes reasonCodeId={line.reasonCodeId} />
      {line.reason && <p>“{line.reason}”</p>}
    </div>
  );
}

export interface LineDialogProps {
  view: ReconciliationView;
  row: LossLineRow | null;
  timezone: string;
  /** a manual line of an editable draft: Remove */
  onRemove?: (uid: string) => void;
  onClose: () => void;
}

/** The row's dialog (owner P02 D13): a candidate's calculation, or a manual line with Remove on an editable draft. */
export function LineDialog({ view, row, timezone, onRemove, onClose }: LineDialogProps) {
  const kind = row ? (row.type === 'candidate' ? row.candidate.kind : row.line.kind) : '';
  const quantity = row ? (row.type === 'candidate' ? row.candidate.quantity : row.line.quantity) : null;
  const manual = row?.type === 'manual' ? row : null;
  return (
    <DialogShell
      open={row !== null}
      onOpenChange={(open) => !open && onClose()}
      title={row?.type === 'candidate' ? 'How was this calculated?' : 'Manual line'}
      subtitle={row ? <>{KIND_LABELS[kind] ?? kind} · <Quantity value={quantity} uom={row.uom} /></> : undefined}
      testId="line-dialog"
      footer={
        <>
          {manual && onRemove && (
            <Button variant="secondary" data-testid="manual-line-remove" onClick={() => onRemove(manual.line.uid)}>
              Remove
            </Button>
          )}
          <Button onClick={onClose}>Close</Button>
        </>
      }
    >
      {row?.type === 'candidate' && <CandidateBody row={row} timezone={timezone} />}
      {manual && <ManualBody row={manual} view={view} />}
    </DialogShell>
  );
}
