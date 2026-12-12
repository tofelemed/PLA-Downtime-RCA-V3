import { Badge } from '@/components/ui/badge';
import { Input } from '@/features/ux-kit/controls/input';
import type { CandidateView, ManualKind, ReconciliationLineView, RevisionLifecycle } from '@/api/v2/types/reconciliation';
import { EventRcaChip } from '@/features/rca/components/event-rca-chip';
import { StartRcaLink } from '@/features/rca/components/start-rca-link';
import { DecimalInput } from '@/features/ux-kit/decimal-input';
import { DRAFT_ACTION_LABELS, lossBasisLabel } from '@/features/ux-kit/labels';
import { RequiredMarker } from '@/features/ux-kit/form-field';
import { Quantity } from '@/features/ux-kit/quantity';
import { StatusBadge } from '@/features/ux-kit/status-badge';
import { toneIcon } from '@/features/ux-kit/status-tone';
import { effectiveDiffers } from '../model/candidate-derivation';
import { candidateStateLabel, KIND_LABELS } from '../model/display';
import { CandidateDecision, DecisionAction, decisionProblems, DraftState, setDecision } from '../model/draft-lines';
import type { WorkflowIssue } from '../model/workflow-errors';
import { CandidateDerivation } from './candidate-derivation';
import { EventLink } from './event-link';
import { LineCodes } from './line-codes';
import { LineIssues } from './line-issues';
import { LINK_CLASS } from '@/features/ux-kit/link-class';

export interface CandidateRowProps {
  candidate: CandidateView;
  /** the shown revision's lifecycle: an undecided candidate of an approved revision reads its settled state */
  lifecycle?: RevisionLifecycle;
  uom: string | null;
  saved: ReconciliationLineView | null;
  decision: CandidateDecision | null;
  setDraft: (next: (state: DraftState) => DraftState) => void;
  issues: WorkflowIssue[];
  readOnly: boolean;
  timezone: string;
}

const ACTIONS: DecisionAction[] = ['accept', 'adjust', 'replace', 'reject'];
const REPLACE_KINDS: ManualKind[] = ['availability', 'performance', 'quality', 'bridge'];

/** The decision on the candidate ("Proposed (no decision)" until one is chosen). */
function DecisionSelect({ decision, onChange }: { decision: CandidateDecision | null; onChange: (next: CandidateDecision | null) => void }) {
  return (
    <select aria-label="Decision" data-testid="candidate-decision" className="ml-auto h-8 rounded-md border border-input bg-background px-2" value={decision?.action ?? ''} onChange={(e) => onChange(e.target.value ? { action: e.target.value as DecisionAction } : null)}>
      <option value="">Proposed (no decision)</option>
      {ACTIONS.map((a) => (
        <option key={a} value={a}>
          {DRAFT_ACTION_LABELS[a]}
        </option>
      ))}
    </select>
  );
}

/**
 * The row's head in a fixed order (UI review 10.18): below 640 px line 1 the kind, quantity and source, line 2 the reason,
 * line 3 the state badge and "Start investigation" (and the decision); from 640 px the groups dissolve into one row.
 */
const LINES = 'flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2';
const LINE = 'flex flex-wrap items-center gap-2 sm:contents';

/** One candidate (ACC07/ACC08): provenance, server state (a neutral badge; a changed candidate a danger badge, page 10 ruling 18), the pending decision and its fields. */
export function CandidateRow({ candidate, lifecycle, uom, saved, decision, setDraft, issues, readOnly, timezone }: CandidateRowProps) {
  const update = (next: CandidateDecision | null) => setDraft((s) => setDecision(s, candidate.autoKey, next));
  const patch = (fields: Partial<CandidateDecision>) => decision && update({ ...decision, ...fields });
  const problems = decision ? decisionProblems(decision) : [];
  const overrideRemoved = saved !== null && decision === null;
  return (
    <div className="rounded-md border p-2 text-sm" data-testid="candidate-row" data-auto-key={candidate.autoKey} data-state={candidate.state}>
      <div className={LINES} data-testid="candidate-lines">
        <div className={LINE}>
          <Badge variant="outline">{KIND_LABELS[candidate.kind] ?? candidate.kind}</Badge>
          <Quantity value={candidate.quantity} uom={uom} />
          {effectiveDiffers(candidate) && (
            <span className="text-xs" data-testid="candidate-effective">
              counts as <Quantity value={candidate.effectiveQuantity} uom={uom} />
            </span>
          )}
          <span className="text-xs text-muted-foreground">
            {candidate.basis === 'declared' ? 'Declared' : `Automatic (${lossBasisLabel(candidate.basis).toLowerCase()})`} ·{' '}
            {candidate.causeEventId ? <EventLink eventId={candidate.causeEventId} className={LINK_CLASS}>{candidate.basis === 'declared' ? 'from production loss event' : 'from a recorded event'}</EventLink> : 'no cause event'}
          </span>
          {candidate.causeEventRca && <EventRcaChip rcaState={candidate.causeEventRca.state} caseId={candidate.causeEventRca.caseId} />}
        </div>
        <div className={LINE}>
          <LineCodes reasonCodeId={saved?.reasonCodeId ?? candidate.reasonCodeId} impactCodeId={saved?.impactCodeId ?? candidate.impactCodeId} showImpact flagUncoded={candidate.causeEventId !== null} />
        </div>
        <div className={LINE}>
          <StatusBadge tone="neutral" data-testid="candidate-state">{candidateStateLabel(candidate.state, lifecycle)}</StatusBadge>
          <StartRcaLink context={{ eventId: candidate.causeEventId, lossLineId: candidate.lossLineId }} label="Start investigation for this loss line" />
          {saved?.flags.includes('baseline_changed') && (
            <StatusBadge tone="danger" icon={toneIcon('danger')} data-testid="candidate-changed">
              Candidate changed since the decision — save again
            </StatusBadge>
          )}
          {!readOnly && <DecisionSelect decision={decision} onChange={update} />}
        </div>
      </div>
      {candidate.derivation && <CandidateDerivation derivation={candidate.derivation} uom={uom} timezone={timezone} />}
      {overrideRemoved && !readOnly && (
        <p className="mt-1 text-xs text-warning" data-testid="override-preview">
          Decision removed: after saving, the candidate counts again as proposed (<Quantity value={candidate.quantity} uom={uom} />).
        </p>
      )}
      {decision && !readOnly && (
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          {(decision.action === 'adjust' || decision.action === 'replace') && (
            <DecimalInput aria-label="Quantity" value={decision.quantity ?? null} onChange={(q) => patch({ quantity: q ?? undefined })} />
          )}
          {decision.action === 'replace' && (
            <select aria-label="Replacement kind" className="h-8 rounded-md border border-input bg-background px-2 text-[13px] max-md:h-10" value={decision.kind ?? ''} onChange={(e) => patch({ kind: e.target.value as ManualKind })}>
              <option value="">Kind…</option>
              {REPLACE_KINDS.map((k) => (
                <option key={k} value={k}>
                  {KIND_LABELS[k]}
                </option>
              ))}
            </select>
          )}
          {decision.action !== 'accept' && (
            <label className="space-y-1 text-sm">
              <span>Reason<RequiredMarker /></span>
              <Input aria-label="Reason" required value={decision.reason ?? ''} onChange={(e) => patch({ reason: e.target.value })} />
            </label>
          )}
        </div>
      )}
      <LineIssues problems={readOnly ? [] : problems} issues={issues} uom={uom} />
    </div>
  );
}
