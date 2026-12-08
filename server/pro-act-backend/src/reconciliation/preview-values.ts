import {
  LossLineDraft,
  PeriodAccounting,
} from '../domain/accounting/accounting.types';
import { formatDec } from '../domain/actuals/decimal';
import { CandidateOutcome } from '../domain/reconciliation/reconciliation.types';
import { ReconciledCandidate } from '../domain/valuation/reconciled-valuation';
import { ValuationContext } from '../domain/valuation/valuation.types';
import { runValuationContext } from '../valuation/run-valuation-context';
import { SliceOwner, valueRunLines } from '../valuation/run-valuation';
import { ProposalValues, valuesOf } from './proposal-values';
import { RevisionState } from './revision-state';
import { valuedReconciliation } from './reviewed-valuation';

/** The new run's frozen valuation the preview is valued in (the context it would store and the slice owners). */
export interface PreviewValuation {
  context: ValuationContext;
  profiles: ReadonlyMap<string, SliceOwner>;
}

const UNKEPT = new Set(['rejected', 'replaced']);

/** The preview's plan candidates, valued in the new context, with the approved decisions re-applied (`outcomes`). */
function previewCandidates(
  lines: readonly LossLineDraft[],
  outcomes: readonly CandidateOutcome[],
  valuation: PreviewValuation,
): ReconciledCandidate[] {
  const decided = new Map(outcomes.map((o) => [o.autoKey, o]));
  const valued = valueRunLines(lines, valuation.context, valuation.profiles);
  return lines.flatMap((line, i) => {
    const outcome = decided.get(line.autoKey);
    if (!outcome) return [];
    return [
      {
        lossLineId: line.autoKey,
        sliceId: line.sliceId,
        kind: line.kind,
        quantity: line.quantity,
        effectiveQuantity: outcome.effectiveQuantity,
        state: outcome.state,
        impactCodeId: line.cause?.impactCodeId ?? null,
        valuation: valued[i],
      },
    ];
  });
}

/** Hours the preview's kept automatic downtime lines with a cause already charge (policy v3 manual line hours). */
function claimedOf(
  lines: readonly LossLineDraft[],
  candidates: readonly ReconciledCandidate[],
) {
  const kept = new Set(
    candidates
      .filter((c) => !UNKEPT.has(c.state) && c.effectiveQuantity.gt(0))
      .map((c) => c.lossLineId),
  );
  return lines
    .filter((l) => l.kind === 'availability' && l.cause && kept.has(l.autoKey))
    .map((l) => ({
      from: l.segmentStart.getTime(),
      to: l.segmentEnd.getTime(),
    }));
}

/**
 * Ruling 8 Dec (money-only restatement): the change proposal's after side in money — the preview's plan candidates
 * with the approved decisions re-applied, plus the revision's own-quantity lines, valued in the new run's frozen
 * valuation (normalised as every stored run's, `runValuationContext`), as the approved side's `approvedValuesPart`.
 * Empty without a valuation (nothing to compare).
 */
export function previewValuesPart(
  state: RevisionState,
  preview: PeriodAccounting,
  outcomes: readonly CandidateOutcome[],
  valuation: PreviewValuation | undefined,
): { values?: ProposalValues } {
  const context = runValuationContext({
    valuationContext: valuation?.context ?? null,
  });
  if (!valuation || !context) return {};
  const lines = preview.lines.filter((l) => l.ledger === 'plan');
  const candidates = previewCandidates(lines, outcomes, {
    ...valuation,
    context,
  });
  const result = valuedReconciliation(state, context, {
    candidates,
    claimed: () => claimedOf(lines, candidates),
  });
  const view = context.policy.defaultBasis;
  return {
    values: valuesOf(
      {
        view,
        policyVersion: context.policy.version,
        currencies: context.policy.currencies,
      },
      result.slices
        .filter((t) => t.view === view)
        .map((t) => ({
          currency: t.currency,
          amount: t.amount === null ? null : formatDec(t.amount),
          status: t.status,
        })),
    ),
  };
}
