import type { RevisionLifecycle } from '@/api/v2/types/reconciliation';
import { EventRcaChip } from '@/features/rca/components/event-rca-chip';
import { StartRcaLink } from '@/features/rca/components/start-rca-link';
import { DRAFT_ACTION_LABELS } from '@/features/ux-kit/labels';
import { LINK_CLASS } from '@/features/ux-kit/link-class';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { useNumberFormat } from '@/features/ux-kit/use-number-format';
import { candidateStateLabel } from '../model/display';
import type { CandidateDecision, DecisionAction } from '../model/draft-lines';
import { EventLink } from './event-link';
import { useReasonName } from './line-codes';
import type { LossLineRow } from './loss-line-rows';

const ACTIONS: DecisionAction[] = ['accept', 'adjust', 'replace', 'reject'];

const notCoded = (
  <StatusBadge tone="warning" icon={toneIcon('warning')} data-testid="line-not-coded">
    Not coded
  </StatusBadge>
);

/** The reason by name only (owner P02 D13); "Not coded" where an event caused the line and nobody coded it. */
export function ReasonCell({ row }: { row: LossLineRow }) {
  const codeId = row.type === 'candidate' ? (row.saved?.reasonCodeId ?? row.candidate.reasonCodeId) : row.line.reasonCodeId;
  const name = useReasonName(codeId);
  if (name) return <span data-testid="line-reason-code">{name}</span>;
  if (row.type === 'candidate') return row.candidate.causeEventId ? notCoded : <span className="text-muted-foreground">—</span>;
  if (row.line.missingCode) return notCoded;
  return <span>{row.line.reason ?? '—'}</span>;
}

/** Where the line comes from: the event (a link that keeps this page as the way back), several events, or none. */
export function SourceCell({ row }: { row: LossLineRow }) {
  const { number } = useNumberFormat();
  if (row.type === 'candidate') {
    const { causeEventId, basis } = row.candidate;
    if (!causeEventId) return <span className="text-muted-foreground">No event</span>;
    return (
      <EventLink eventId={causeEventId} className={LINK_CLASS}>
        {basis === 'declared' ? 'Loss event' : 'Recorded event'}
      </EventLink>
    );
  }
  const ids = row.line.eventIds;
  if (ids.length === 1) return <EventLink eventId={ids[0]} className={LINK_CLASS}>Event</EventLink>;
  if (ids.length > 1) return <span data-testid="manual-line-events">{number(ids.length)} events</span>;
  return <span className="text-muted-foreground">{row.line.missingEvent ? 'No event' : '—'}</span>;
}

/** The line's state: the server's, a changed candidate or a refusal as danger (page 10 ruling 18), a manual line as such. */
export function StateCell({ row, lifecycle }: { row: LossLineRow; lifecycle: RevisionLifecycle }) {
  if (row.issues.length > 0) {
    return (
      <StatusBadge tone="danger" icon={toneIcon('danger')} data-testid="line-refused">
        Refused
      </StatusBadge>
    );
  }
  if (row.type === 'manual') return <StatusBadge tone="neutral">Manual</StatusBadge>;
  if (row.saved?.flags.includes('baseline_changed')) {
    return (
      <StatusBadge tone="danger" icon={toneIcon('danger')} data-testid="candidate-changed">
        Changed: save again
      </StatusBadge>
    );
  }
  return (
    <StatusBadge tone="neutral" data-testid="candidate-state">
      {candidateStateLabel(row.candidate.state, lifecycle)}
    </StatusBadge>
  );
}

/** The decision on a candidate, inline (owner P02 D13): "No decision" until one is chosen. */
export function DecisionSelect({ decision, onChange }: { decision: CandidateDecision | null; onChange: (action: DecisionAction | null) => void }) {
  return (
    <select aria-label="Decision" data-testid="candidate-decision" className="h-8 rounded-md border border-input bg-background px-2 text-[13px]" value={decision?.action ?? ''} onChange={(e) => onChange(e.target.value ? (e.target.value as DecisionAction) : null)}>
      <option value="">No decision</option>
      {ACTIONS.map((a) => (
        <option key={a} value={a}>
          {a === 'accept' ? DRAFT_ACTION_LABELS[a] : `${DRAFT_ACTION_LABELS[a]}…`}
        </option>
      ))}
    </select>
  );
}

/** The investigation of the line's event: its open case, or "Start investigation" for RCA writers. */
export function InvestigateCell({ row }: { row: LossLineRow }) {
  if (row.type === 'manual') return null;
  const { causeEventRca, causeEventId, lossLineId } = row.candidate;
  if (causeEventRca) return <EventRcaChip rcaState={causeEventRca.state} caseId={causeEventRca.caseId} />;
  return <StartRcaLink context={{ eventId: causeEventId, lossLineId }} label="Start investigation for this loss line" flat />;
}
