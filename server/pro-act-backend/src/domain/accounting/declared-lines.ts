import { Decimal } from 'decimal.js';
import { Dec, formatDec, ZERO } from '../actuals/decimal';
import { isWeighted } from '../events/reason-weights';
import {
  LossEvent,
  LossKind,
  LossLineDraft,
  PeriodAccountingInput,
  SliceInput,
} from './accounting.types';
import { autoKey } from './auto-key';
import { sumOf } from './claims';
import {
  REASON_NOT_PLANT_CODE,
  reasonComponentKey,
} from './reason-component-key';
import { reasonPart } from './reason-split';
import { segmentSlice } from './segmentation';
import { timeLines } from './time-lines';

/** Line flag naming the declared shortfall a share line was cut from: `declared_shortfall:<quantity>`. */
export const DECLARED_SHORTFALL_FLAG = 'declared_shortfall';
/** Plan-totals flag of the stops cross-check: `stops_cross_check:<quantity>:<uom>` (information, never a line). */
export const STOPS_CROSS_CHECK_FLAG = 'stops_cross_check';

const SCALE = 8;

/** Line flag of a recovery share of the declared shortfall (a `gain` line, Task 13). */
export const DECLARED_RECOVERY_FLAG = 'declared_recovery';

/**
 * One reason of the declared shortfall: the cause (the event, per reason when split), its weight and
 * whether it is a recovery share (Task 13: booked as a gain, offsetting the loss shares).
 */
interface ReasonShare {
  cause: LossEvent;
  weight: Dec;
  recovery: boolean;
}

/** The reasons of a production loss: its weighted split, else its single reason (weight 1), else none. */
function sharesOf(event: LossEvent): ReasonShare[] {
  const weights = event.reasonWeights;
  if (isWeighted(weights)) {
    return weights.map((reason) => ({
      cause: reasonPart(event, reason),
      weight: new Dec(reason.weight),
      recovery: reason.recovery === true,
    }));
  }
  return event.reasonCodeId
    ? [{ cause: event, weight: new Dec(1), recovery: false }]
    : [];
}

/**
 * `shortfall × weight` rounded to 8 places. When the weights add up to 1 the last share takes the remainder, so
 * the parts add up to the shortfall exactly; a gateway partial (Σ < 1, decision 15) books each share alone and
 * the rest stays in the residual. Weights are signed: a recovery share's negative weight gives its (negative) gain.
 */
export function shareQuantities(
  shortfall: Dec,
  weights: readonly Dec[],
): Dec[] {
  if (weights.length === 0) return [];
  const share = (w: Dec): Dec =>
    shortfall.mul(w).toDecimalPlaces(SCALE, Decimal.ROUND_HALF_EVEN);
  if (!sumOf(weights).eq(1)) return weights.map(share);
  const head = weights.slice(0, -1).map(share);
  return [...head, shortfall.minus(sumOf(head))];
}

/** D02: the component the cause's reason charges on its event, as of the event start; a non-plant code none. */
function kindOf(
  input: PeriodAccountingInput,
  event: LossEvent,
  reasonCodeId: string,
): { kind: LossKind; notPlantCode: boolean } {
  const key = reasonComponentKey(event.eventId, reasonCodeId);
  const notPlantCode = input.notPlantCodes?.includes(key) === true;
  const component = notPlantCode ? null : input.reasonComponents?.[key];
  return { kind: component ?? 'unaccounted_classified', notPlantCode };
}

function shareFlags(
  share: ReasonShare & { shortfall: Dec },
  notPlantCode: boolean,
): string[] {
  return [
    `${DECLARED_SHORTFALL_FLAG}:${formatDec(share.shortfall)}`,
    ...(share.recovery ? [DECLARED_RECOVERY_FLAG] : []),
    ...(notPlantCode ? [REASON_NOT_PLANT_CODE] : []),
  ];
}

function shareLine(
  input: PeriodAccountingInput,
  slice: SliceInput,
  share: ReasonShare & { quantity: Dec; shortfall: Dec },
): LossLineDraft {
  const { cause } = share;
  const reason = kindOf(input, cause, cause.reasonCodeId ?? '');
  const kind = share.recovery ? 'gain' : reason.kind;
  return {
    ledger: 'plan',
    kind,
    sliceId: slice.sliceId,
    segmentStart: slice.window.start,
    segmentEnd: slice.window.end,
    quantity: share.quantity,
    uom: slice.uom,
    basis: 'declared',
    rateVersionId: null,
    cause,
    scheduleClass: cause.scheduleClass,
    oeeComponent:
      kind === 'unaccounted_classified' || kind === 'gain' ? null : kind,
    flags: shareFlags(share, reason.notPlantCode),
    evidence: [
      {
        eventId: cause.eventId,
        eventRevisionId: cause.revisionId,
        occurrenceId: cause.occurrenceId,
        share: share.weight.toFixed(SCALE),
        clippedStart: cause.start,
        clippedEnd: cause.end ?? slice.window.end,
      },
    ],
    autoKey: autoKey(
      { ledger: 'plan', kind, sliceId: slice.sliceId },
      slice.window.start,
      cause,
    ),
  };
}

/**
 * Declared mode (spec §4, Global Constraint 12): one plan line per reason share of the declared
 * shortfall, `basis = declared`, kind = the reason's OEE component (`unaccounted_classified` without
 * one). An uncoded event has no lines (its shortfall stays in the residual); a shortfall ≤ 0 is no loss.
 * Task 13: a recovery share is a signed `gain` line (negative quantity, the event as its cause), so
 * Σ loss lines − recovery = the shortfall and the gross loss is Σ the loss shares.
 */
export function declaredLines(
  input: PeriodAccountingInput,
  slice: SliceInput,
  event: LossEvent,
): LossLineDraft[] {
  const shortfall = new Dec(event.declaredFigures?.shortfall ?? 0);
  if (shortfall.lte(ZERO)) return [];
  const shares = sharesOf(event);
  const quantities = shareQuantities(
    shortfall,
    shares.map((s) => (s.recovery ? s.weight.neg() : s.weight)),
  );
  return shares.map((share, i) =>
    shareLine(input, slice, { ...share, quantity: quantities[i], shortfall }),
  );
}

/**
 * The stops cross-check (information only): Σ clipped full-stop time of the slice × the approved planning
 * rate. Null when the slice has no planning rate or a stopped segment has none; the segment count is
 * reported with the run's statistics.
 */
export function stopsAtPlanningRate(
  input: PeriodAccountingInput,
  slice: SliceInput,
): { quantity: Dec; segments: number } | null {
  if (slice.planningRates.length === 0) return null;
  const segments = segmentSlice(input, slice, true);
  const stopped = segments.filter((s) => !s.excluded && s.stops.length > 0);
  if (stopped.some((s) => s.planning === null)) return null;
  const lines = timeLines(stopped, {
    ledger: 'plan',
    sliceId: slice.sliceId,
    uom: slice.uom,
    basis: 'planning',
  });
  const quantity = sumOf(
    lines.filter((l) => l.kind === 'availability').map((l) => l.quantity),
  );
  return { quantity, segments: segments.length };
}

/** The cross-check figure as a totals flag, `stops_cross_check:<quantity>:<uom>`. */
export function stopsCrossCheckFlag(quantity: Dec, uom: string | null): string {
  return `${STOPS_CROSS_CHECK_FLAG}:${formatDec(quantity)}:${uom ?? ''}`;
}

/** Reads the cross-check flag back as `{ stops_cross_check: { quantity, uom } }`; null when absent. */
export function readStopsCrossCheck(
  flags: readonly string[],
): { stops_cross_check: { quantity: string; uom: string | null } } | null {
  const prefix = `${STOPS_CROSS_CHECK_FLAG}:`;
  const flag = flags.find((f) => f.startsWith(prefix));
  if (!flag) return null;
  const [quantity, uom] = flag.slice(prefix.length).split(':');
  return { stops_cross_check: { quantity, uom: uom || null } };
}
