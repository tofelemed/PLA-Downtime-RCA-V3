import { toDec } from '../actuals/decimal';
import {
  PeriodAccountingInput,
  Segment,
  SliceActualsInput,
  SliceInput,
} from '../accounting/accounting.types';
import {
  actualEstimated,
  chooseDeclaredEvent,
  DECLARED_ACTUAL_ESTIMATED,
  DECLARED_SINGLE_SLICE,
} from '../accounting/declared-ledger';
import { IdealTimes, idealTimes } from './ideal-time';

/**
 * Owner decision 2026-12-12 (MQTT simplification): the good output V of a declared run's operational OEE — the
 * actual of the period's chosen production-loss event (`chooseDeclaredEvent`, as the declared ledger's `actualOf`
 * picks it), in the event's unit. Gross is unknown (OT sends no reject tonnes), so P and Q stay unavailable.
 */
export interface DeclaredOutput {
  actuals: SliceActualsInput;
  /** why the figure is provisional (`declared_actual_estimated`), else null */
  provisional: string | null;
}

/** The declared output of the run, or null (computed basis, no chosen event, or the event has no actual). */
export function declaredOutputOf(
  input: PeriodAccountingInput,
): DeclaredOutput | null {
  if (input.policy.lossBasis !== 'declared') return null;
  const figures = chooseDeclaredEvent(input).event?.declaredFigures;
  const good = toDec(figures?.actual ?? null);
  if (!figures || good === null) return null;
  return {
    actuals: { gross: null, good: good.toFixed(), uom: figures.uom },
    provisional: actualEstimated(figures) ? DECLARED_ACTUAL_ESTIMATED : null,
  };
}

/** One product slice's segments as the KPI step cut them. */
export interface SliceSegments {
  slice: SliceInput;
  segments: readonly Segment[];
}

const noIdeal = (reason: string): IdealTimes => ({
  idealGross: null,
  idealGood: null,
  grossReason: reason,
  goodReason: reason,
});

/**
 * V and U of the whole period from the declared actual, weighted by the sustained rate over every slice's segments
 * (the actual is one period figure; concurrent streams are not combined, as for measured output).
 */
export function declaredPeriodIdeal(
  slices: readonly SliceSegments[],
  output: DeclaredOutput,
): IdealTimes {
  const first = slices[0];
  if (!first) return noIdeal('no_slices');
  if (slices.some((s) => s.slice.concurrent))
    return noIdeal('concurrent_streams');
  return idealTimes(
    { ...first.slice, actuals: output.actuals },
    slices.flatMap((s) => s.segments),
  );
}

/**
 * V and U of one slice from the declared actual: the period's figure when the period has one slice; with several,
 * the declared figure cannot be split by product (`declared_single_slice`).
 */
export function declaredSliceIdeal(
  part: SliceSegments,
  sliceCount: number,
  output: DeclaredOutput,
): IdealTimes {
  if (sliceCount > 1) return noIdeal(DECLARED_SINGLE_SLICE);
  return idealTimes({ ...part.slice, actuals: output.actuals }, part.segments);
}
