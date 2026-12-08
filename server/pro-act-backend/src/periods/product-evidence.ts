/** Evidence of the running product of a unit (5.3b, P03): a grade transition's to-product or a PLA message's product. */
export interface ProductEvidence {
  /** the transition start; for a declared payload, the period start */
  at: Date;
  productId: string;
  source: 'grade_transition' | 'declared_payload';
  eventId: string;
}

export type EvidenceSliceSource = 'evidence_transition' | 'evidence_declared';

/** A part of the window with the running product evidence gives it; `productId` null = no evidence (the plan rules). */
export interface RunningProductSpan {
  from: Date;
  to: Date;
  productId: string | null;
  source: EvidenceSliceSource | null;
}

const byAt = (a: ProductEvidence, b: ProductEvidence) =>
  a.at.getTime() - b.at.getTime();

/** Adjacent spans of the same product and source are one. */
function merged(spans: readonly RunningProductSpan[]): RunningProductSpan[] {
  const out: RunningProductSpan[] = [];
  for (const span of spans) {
    const last = out[out.length - 1];
    if (
      last &&
      last.productId === span.productId &&
      last.source === span.source
    ) {
      last.to = span.to;
    } else {
      out.push({ ...span });
    }
  }
  return out;
}

/** One span from `from` to the window end with the product of `change` (or the fallback when none). */
function spanFrom(
  from: Date,
  to: Date,
  change: ProductEvidence | undefined,
  fallbackProductId: string | null,
): RunningProductSpan {
  return change
    ? { from, to, productId: change.productId, source: 'evidence_transition' }
    : { from, to, productId: fallbackProductId, source: null };
}

/** The spans grade transitions give the window: the carried-in product, then a cut at each later transition. */
function transitionSpans(
  window: { from: Date; to: Date },
  transitions: readonly ProductEvidence[],
  fallbackProductId: string | null,
): RunningProductSpan[] {
  const carried = transitions.filter((e) => e.at <= window.from).pop();
  let current = spanFrom(window.from, window.to, carried, fallbackProductId);
  const spans: RunningProductSpan[] = [];
  for (const change of transitions.filter((e) => e.at > window.from)) {
    spans.push({ ...current, to: change.at });
    current = spanFrom(change.at, window.to, change, fallbackProductId);
  }
  return merged([...spans, current]);
}

/**
 * The running product over a window (5.3b, P03). A `declared_payload` item covers the whole window and wins (the
 * latest one). Otherwise the product at an instant is the to-product of the latest transition with `at ≤ instant`,
 * so a transition before the window carries in; before any transition the `fallbackProductId` holds (source null).
 */
export function runningProductSpans(
  window: { from: Date; to: Date },
  evidence: readonly ProductEvidence[],
  fallbackProductId: string | null,
): RunningProductSpan[] {
  const declared = evidence
    .filter((e) => e.source === 'declared_payload')
    .sort(byAt)
    .pop();
  if (declared) {
    return [
      { ...window, productId: declared.productId, source: 'evidence_declared' },
    ];
  }
  const transitions = evidence
    .filter((e) => e.source === 'grade_transition' && e.at < window.to)
    .sort(byAt);
  return transitionSpans(window, transitions, fallbackProductId);
}
