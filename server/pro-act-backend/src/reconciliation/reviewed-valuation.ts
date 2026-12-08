import { Dec, formatDec } from '../domain/actuals/decimal';
import {
  reconciledValuation,
  ReconciledCandidate,
  ReconciledLine,
  ReconciledValuation,
} from '../domain/valuation/reconciled-valuation';
import {
  ManualHours,
  manualLineHours,
  Span,
} from '../domain/valuation/manual-line-hours';
import {
  FX_FREE_REVIEW_FROM,
  ValuationContext,
} from '../domain/valuation/valuation.types';
import { loadLineValuation } from '../domain/valuation/valuation-snapshot';
import { ValuationTotal } from '../domain/valuation/valuation-totals';
import { runValuationContext } from '../valuation/run-valuation-context';
import { decOf, RevisionState } from './revision-state';

/** Lines with a quantity of their own (decisions on candidates are valued on the candidate). */
const OWN_QUANTITY_ACTIONS = new Set(['manual', 'replace', 'tolerance']);

export interface ReviewedAmount {
  currency: string;
  amount: string | null;
  reason: string | null;
  /** runs valued before `FX_FREE_REVIEW_FROM` only (D-P8-6): always empty since USD only */
  fxRateIds?: string[];
}

export interface ReviewedLineValuation {
  source: 'candidate' | 'line';
  id: string;
  sliceId: string;
  kind: string;
  quantity: string;
  views: Array<{
    view: string;
    status: string;
    reason: string | null;
    rateVersionIds: string[];
    amounts: ReviewedAmount[];
    notes?: string[];
  }>;
}

export interface ReviewedValueTotal {
  sliceId: string;
  view: string;
  currency: string;
  amount: string | null;
  status: string;
  reasons: string[];
  unvaluedQuantity: string;
  unvaluedSeconds: string;
  valuedLines: number;
  unvaluedLines: number;
}

/** The FX keys of a slice total in the reviewed content of runs valued before `FX_FREE_REVIEW_FROM` (D-P8-6). */
interface LegacyFxTotal {
  nativeAmount: string;
  fxMissingLines: number;
  fxRateIds: string[];
}

/** The valuation part of the reviewed content (and of the approval snapshot). */
export interface ReviewedValuation {
  engineVersion: string;
  policyId: string | null;
  policyVersion: number | null;
  approved: boolean;
  defaultView: string;
  currencies: string[];
  timeBasisRule: string;
  /** runs valued before `FX_FREE_REVIEW_FROM` only (D-P8-6) */
  fxPolicy?: string;
  lines: ReviewedLineValuation[];
  slices: Array<ReviewedValueTotal & Partial<LegacyFxTotal>>;
}

const FX_FREE_PARTS = FX_FREE_REVIEW_FROM.split('.').map(Number);

/**
 * D-P8-6: whether a run valued under `engineVersion` keeps the FX keys in its reviewed content — true when the
 * version is below `FX_FREE_REVIEW_FROM`, compared numerically part by part (2.9.0 < 2.10.0).
 */
export function keepsFxReviewShape(engineVersion: string): boolean {
  const parts = engineVersion.split('.').map((p) => Number.parseInt(p, 10));
  for (let i = 0; i < FX_FREE_PARTS.length; i++) {
    const part = Number.isNaN(parts[i]) ? 0 : (parts[i] ?? 0);
    if (part !== FX_FREE_PARTS[i]) return part < FX_FREE_PARTS[i];
  }
  return false;
}

/**
 * The FX keys the code before 8.2a wrote for a run valued before `FX_FREE_REVIEW_FROM`, so its reviewed content and
 * hash stay exactly as computed then (D-P8-6). Since USD only (2.9.0) nothing is converted: every `fxRateIds` is
 * empty, no amount is provisional, and `fxMissingLines` counts the valued lines without a USD amount.
 */
function legacyFxTotal(total: ValuationTotal): LegacyFxTotal {
  return {
    nativeAmount: formatDec(total.nativeAmount),
    fxMissingLines: total.missingLines,
    fxRateIds: [],
  };
}

function lineView(
  line: ReconciledLine,
  legacy: boolean,
): ReviewedLineValuation {
  return {
    source: line.source,
    id: line.id,
    sliceId: line.sliceId,
    kind: line.kind,
    quantity: formatDec(line.quantity),
    views: line.valuation.views.map((v) => ({
      view: v.view,
      status: v.status,
      reason: v.reason,
      rateVersionIds: [...new Set(v.components.map((c) => c.rateVersionId))],
      amounts: v.amounts.map((a) => ({
        currency: a.currency,
        amount: a.amount === null ? null : formatDec(a.amount),
        reason: a.reason,
        ...(legacy ? { fxRateIds: [] } : {}),
      })),
      // economic view only (policy v3), so older reviewed content keeps its exact shape and hash
      ...(v.notes ? { notes: v.notes } : {}),
    })),
  };
}

function totalView(
  total: ValuationTotal,
  legacy: boolean,
): ReviewedValueTotal & Partial<LegacyFxTotal> {
  return {
    sliceId: total.sliceId,
    view: total.view,
    currency: total.currency,
    amount: total.amount === null ? null : formatDec(total.amount),
    status: total.status,
    reasons: total.reasons,
    unvaluedQuantity: formatDec(total.unvaluedQuantity),
    unvaluedSeconds: formatDec(total.unvaluedSeconds),
    valuedLines: total.valuedLines,
    unvaluedLines: total.unvaluedLines,
    ...(legacy ? legacyFxTotal(total) : {}),
  };
}

/** The run's plan-ledger candidates with their decided state and quantity. */
function candidatesOf(state: RevisionState): ReconciledCandidate[] {
  const outcomes = new Map(
    state.reconciliation.candidates.map((c) => [c.autoKey, c]),
  );
  return state.candidateLines.map((line) => {
    const outcome = outcomes.get(line.autoKey ?? line.id);
    const quantity = decOf(line.quantity) ?? new Dec(0);
    return {
      lossLineId: line.id,
      sliceId: line.sliceId,
      kind: line.kind,
      quantity,
      effectiveQuantity: outcome?.effectiveQuantity ?? quantity,
      state: outcome?.state ?? 'proposed',
      impactCodeId: line.impactCodeId,
      valuation: loadLineValuation(line.valuation),
    };
  });
}

const UNKEPT = new Set(['rejected', 'replaced']);

/** Hours already charged by kept automatic downtime lines with a cause (their cost-per-hour view). */
function claimedSpans(
  state: RevisionState,
  candidates: readonly ReconciledCandidate[],
): Span[] {
  const kept = new Set(
    candidates
      .filter((c) => !UNKEPT.has(c.state) && c.effectiveQuantity.gt(0))
      .map((c) => c.lossLineId),
  );
  return state.candidateLines
    .filter(
      (l) => l.kind === 'availability' && l.causeEventId && kept.has(l.id),
    )
    .map((l) => ({
      from: l.segmentStart.getTime(),
      to: l.segmentEnd.getTime(),
    }));
}

/** SME V4 (policy v3 `manualLineHours`): verified hours of the manual / replacing downtime lines. */
function hoursOf(
  state: RevisionState,
  claimed: readonly Span[],
): Map<string, ManualHours> {
  const windows = new Map(
    state.slices.map((s) => [
      s.id,
      { from: s.windowFrom.getTime(), to: s.windowTo.getTime() },
    ]),
  );
  const lines = state.lines.flatMap((l) => {
    const window = windows.get(l.sliceId);
    if (!OWN_QUANTITY_ACTIONS.has(l.action) || !l.kind || !window) return [];
    const eventSpans = l.evidence.flatMap(
      (e) => state.eventSpans.get(e.eventId) ?? [],
    );
    return [{ id: l.id, kind: l.kind, window, eventSpans }];
  });
  return manualLineHours(lines, claimed);
}

/**
 * The plan candidates a reconciled valuation values, and the hours their kept downtime lines already charge (read only
 * under policy v3 `manualLineHours`).
 */
export interface ValuedCandidates {
  candidates: readonly ReconciledCandidate[];
  claimed: () => readonly Span[];
}

/** The run's candidates with their decisions, the own-quantity lines and the slices, valued (2.6 × 2.8). */
function reconcile(
  state: RevisionState,
  context: ValuationContext,
): ReconciledValuation {
  const candidates = candidatesOf(state);
  return valuedReconciliation(state, context, {
    candidates,
    claimed: () => claimedSpans(state, candidates),
  });
}

/**
 * The given candidates with their decisions, the revision's own-quantity lines and its slices, valued in `context`:
 * the approved run's candidates (`reconcile`), or a preview's re-decided candidates in a new run's context (the
 * change proposal's after side, `preview-values.ts`).
 */
export function valuedReconciliation(
  state: RevisionState,
  context: ValuationContext,
  valued: ValuedCandidates,
): ReconciledValuation {
  const { candidates } = valued;
  const economic = context.policy.economic;
  const hours = economic?.manualLineHours
    ? hoursOf(state, valued.claimed())
    : null;
  return reconciledValuation({
    context,
    candidates,
    lines: state.lines
      .filter((l) => OWN_QUANTITY_ACTIONS.has(l.action))
      .map((l) => ({
        id: l.id,
        sliceId: l.sliceId,
        kind: l.kind,
        quantity: decOf(l.quantity),
        uom: l.uom,
        impactCodeId: l.impactCodeId,
        ...(hours?.has(l.id) ? { hours: hours.get(l.id) } : {}),
        ...(l.kind === 'reversal' && l.reversesLineId
          ? { reversed: state.reversedValues?.get(l.reversesLineId) ?? null }
          : {}),
      })),
    slices: state.slices.map((s) => ({
      sliceId: s.id,
      profileId: s.profileId,
      ...(economic ? { productId: s.productId } : {}),
      start: s.windowFrom,
      uom:
        state.reconciliation.slices.find((r) => r.sliceId === s.id)?.uom ??
        null,
    })),
  });
}

/** VA-01b: the reconciled plan lines (decided candidates and own-quantity lines) with their valuation. */
export function approvedLedgerLines(state: RevisionState): ReconciledLine[] {
  const context = runValuationContext(state.run);
  return context ? reconcile(state, context).lines : [];
}

/**
 * VA-01: the reconciled plan-ledger valuation per slice, kind, view and currency, persisted at approval
 * (`approved_valuation_totals`) for the reports. Not part of the reviewed content, so submitted hashes
 * are unchanged; empty for runs calculated before plan 2.6 (no frozen context).
 */
export function approvedValueTotals(state: RevisionState): ValuationTotal[] {
  const context = runValuationContext(state.run);
  return context ? reconcile(state, context).totals : [];
}

/**
 * Valuation of the reviewed plan-ledger content (plan 2.6 × 2.8): candidates with their decided quantity
 * and manual lines, valued from the run's frozen context — so the approved figures are reproducible and
 * part of the content hash. null for runs calculated before plan 2.6 (no context): their content (and
 * hash) stays exactly as it was; such revisions are valued after a recompute. USD only (D-P2-6): the context
 * and the candidates' stored amounts are read in USD (`runValuationContext`, `loadLineValuation`), so content
 * submitted with IRR before valuation 2.9.0 no longer matches its submitted hash and must be resubmitted. Runs valued
 * before `FX_FREE_REVIEW_FROM` keep the FX keys of their content (D-P8-6); later runs have none.
 */
export function reviewedValuation(
  state: RevisionState,
): ReviewedValuation | null {
  const context = runValuationContext(state.run);
  if (!context) return null;
  const result = reconcile(state, context);
  const { policy } = context;
  const legacy = keepsFxReviewShape(context.engineVersion);
  return {
    engineVersion: context.engineVersion,
    policyId: policy.id,
    policyVersion: policy.version,
    approved: policy.approved,
    defaultView: policy.defaultBasis,
    currencies: policy.currencies,
    timeBasisRule: policy.timeBasisRule,
    ...(legacy ? { fxPolicy: policy.fxPolicy } : {}),
    lines: result.lines.map((l) => lineView(l, legacy)),
    slices: result.slices.map((t) => totalView(t, legacy)),
  };
}
