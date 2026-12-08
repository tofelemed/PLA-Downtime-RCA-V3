import {
  EngineException,
  QuantityResult,
  QuantitySegment,
} from '../actuals.types';
import { Dec, toDec, ZERO } from '../decimal';
import {
  PROVENANCE_CAPPED,
  PROVENANCE_ENTRY_MAX,
  ProvenanceRuns,
} from '../provenance-runs';
import {
  ActualsSource,
  PeriodFinding,
  SourceCandidate,
  SourceSegment,
} from './period-actuals.types';

const OBSERVED: ReadonlySet<QuantitySegment['kind']> = new Set([
  'delta',
  'reset',
  'rollover',
  'integral',
]);

/** Engine exceptions that are informational for the period (they do not lower the quality state). */
const INFO_CODES: ReadonlySet<string> = new Set(['spanning_event']);

/**
 * A counter or rate signal's engine result (plan 1.7: `counterDelta` / `integrateRate`) as a period
 * source: the quantity is gross, rejects are unknown (a totaliser or rate measures throughput only),
 * measured / estimated quantities come from the segment bases (an estimated end was interpolated at the
 * period boundary), coverage from the observed segments; every engine exception is a problem finding.
 */
export function signalCandidate(
  source: ActualsSource,
  signalId: string,
  result: QuantityResult,
  provenance: ProvenanceRuns | null = null,
): SourceCandidate {
  const figures = provenance
    ? foldedFigures(provenance)
    : segmentFigures(result.segments);
  return {
    source,
    method: result.method.name.startsWith('counter_delta')
      ? 'counter_delta'
      : 'rate_integration',
    label: `signal:${signalId}`,
    basis: 'gross',
    quantity: toDec(result.quantity),
    reject: null,
    ...figures,
    uom: result.method.uom,
    segments: result.segments.map((segment) =>
      segmentOf(signalId, result.method.name, segment),
    ),
    findings: [
      ...result.exceptions.map(findingOf),
      ...cappedMarker(result, provenance),
    ],
  };
}

type Figures = Pick<
  SourceCandidate,
  'measured' | 'estimated' | 'available' | 'observed'
>;

/** Figures from a result's own (complete) segments. */
function segmentFigures(segments: readonly QuantitySegment[]): Figures {
  const observedSegments = segments.filter((s) => OBSERVED.has(s.kind));
  const sum = (basis: 'measured' | 'estimated'): Dec =>
    observedSegments
      .filter((segment) => (segment.basis ?? 'measured') === basis)
      .reduce(
        (total, segment) => total.plus(toDec(segment.quantity) ?? ZERO),
        ZERO,
      );
  return {
    measured: sum('measured'),
    estimated: sum('estimated'),
    // readings exist in the window (counted, excluded or unresolved); gaps alone mean no data
    available: segments.some((s) => s.kind !== 'gap'),
    observed: touchingMerged(observedSegments),
  };
}

/** Figures the fold kept for every piece, whatever the kept segments (I08 security review). */
function foldedFigures(provenance: ProvenanceRuns): Figures {
  const { totals } = provenance;
  return {
    measured: totals.measured,
    estimated: totals.estimated,
    available: totals.available,
    observed: totals.observed.map((span) => ({
      start: new Date(span.start),
      end: new Date(span.end),
    })),
  };
}

/** The info `too_many_samples` finding when the fold left provenance entries out (no figure depends on it). */
function cappedMarker(
  result: QuantityResult,
  provenance: ProvenanceRuns | null,
): PeriodFinding[] {
  if (!provenance) return [];
  const { omittedSegments, omittedExceptions } = provenance;
  if (omittedSegments === 0 && omittedExceptions === 0) return [];
  return [
    {
      code: 'too_many_samples',
      severity: 'info',
      detail: {
        reason: PROVENANCE_CAPPED,
        limit: PROVENANCE_ENTRY_MAX,
        segments: result.segments.length + omittedSegments,
        findings: result.exceptions.length + omittedExceptions,
      },
    },
  ];
}

/** Observed time as intervals, touching ones merged (I08: same union, one interval per observed run). */
function touchingMerged(
  segments: readonly QuantitySegment[],
): SourceCandidate['observed'] {
  const out: SourceCandidate['observed'] = [];
  for (const segment of segments) {
    const start = new Date(segment.from);
    const end = new Date(segment.to);
    const last = out[out.length - 1];
    if (last && last.end.getTime() === start.getTime()) last.end = end;
    else out.push({ start, end });
  }
  return out;
}

function segmentOf(
  signalId: string,
  method: string,
  segment: QuantitySegment,
): SourceSegment {
  return {
    source: `signal:${signalId}`,
    from: segment.from,
    to: segment.to,
    quantity: segment.quantity,
    method: `${method}:${segment.kind}`,
    quality: qualityOf(segment),
  };
}

function qualityOf(segment: QuantitySegment): SourceSegment['quality'] {
  if (OBSERVED.has(segment.kind)) return segment.basis ?? 'measured';
  if (segment.kind === 'gap') return 'missing';
  return 'excluded';
}

function findingOf(exception: EngineException): PeriodFinding {
  return {
    code: exception.code,
    severity: INFO_CODES.has(exception.code) ? 'info' : 'problem',
    from: exception.from,
    to: exception.to,
    detail: exception.detail,
  };
}
