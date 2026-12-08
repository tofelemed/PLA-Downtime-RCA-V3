import { Dec, ZERO } from '../actuals/decimal';
import type { Segment } from '../accounting/accounting.types';
import type { StateSegment } from '../reliability/unit-state';
import type { TimeTerms } from './ideal-time';
import type { KpiDraft, KpiMetric } from './kpi.types';

/**
 * Cohort key of a KPI row whose time terms are already net of unknown state time (D08, T12.4): report SQL must
 * not take U off it again (`unknown-time-sql.ts`).
 */
export const UNKNOWN_TIME_EXCLUDED_COHORT = 'unknownTimeExcluded';
/** P and OEE reason while unknown state time is in the run (O3): output made then still counts in their numerators. */
export const UNKNOWN_TIME_IN_RUN = 'unknown_time_in_run';
/** Availability reason when the scheduled time is all unknown (T12.2). */
export const NO_KNOWN_TIME = 'no_known_time';

/** The KPI rows whose time terms lose U (owner decision 2026-10-19, D08). */
export const UNKNOWN_NET_METRICS: ReadonlySet<KpiMetric> = new Set([
  'availability',
  'performance',
  'oee',
  'scheduled_availability',
  'controllable_availability',
  'onstream_factor',
  'mtbf',
]);

function overlapSeconds(a: StateSegment, b: Segment): number {
  const start = Math.max(a.start.getTime(), b.start.getTime());
  const end = Math.min(a.end.getTime(), b.end.getTime());
  return end > start ? (end - start) / 1000 : 0;
}

/**
 * Unknown state seconds inside the KPI's non-excluded segments (T12.7): unknown time inside an excluded stop or
 * schedule exclusion is already out of S, so it is not taken off twice.
 */
export function unknownSecondsOf(
  timeline: readonly StateSegment[],
  segments: readonly Segment[],
): Dec {
  const known = segments.filter((s) => !s.excluded);
  let seconds = 0;
  for (const state of timeline) {
    if (state.state !== 'unknown') continue;
    for (const segment of known) seconds += overlapSeconds(state, segment);
  }
  return new Dec(seconds);
}

/**
 * S − U clamped at 0, so R − U as `unknown-time-sql.ts` (unknown time is never available time). M1 (P5 review): D is
 * capped at S − U, so a stop recorded inside unknown time never makes run time negative (R′ ≥ 0, the SQL's
 * GREATEST(R − U, 0)); a stop inside unknown time still counts once as a stop and once as unknown (O3).
 */
export function netOfUnknown(terms: TimeTerms, unknown: Dec): TimeTerms {
  const scheduled = Dec.max(ZERO, terms.scheduled.minus(unknown));
  return { scheduled, stopped: Dec.min(scheduled, terms.stopped) };
}

/** Marks a period or slice row of the netted metrics `unknownTimeExcluded` (the state timeline was applied). */
export function markUnknownExcluded(draft: KpiDraft): KpiDraft {
  const level = draft.scope.level;
  if (!UNKNOWN_NET_METRICS.has(draft.metric)) return draft;
  if (level !== 'period' && level !== 'slice') return draft;
  return {
    ...draft,
    cohort: { ...(draft.cohort ?? {}), [UNKNOWN_TIME_EXCLUDED_COHORT]: true },
  };
}
