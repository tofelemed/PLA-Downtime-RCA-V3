import type { LossEvent } from './loss-event.types';

/**
 * How the computed basis books a downtime event (D03): `stop` = availability (stopped time), `micro` = a
 * performance loss in running time, `idle` = time out of the schedule (no demand), `no_loss` = not a full stop.
 */
export type StopTreatment = 'stop' | 'micro' | 'idle' | 'no_loss';

/** Exclusion kind of an idle stop's time (capacity ledger and KPI scheduled time; plan ledger line flag). */
export const IDLE_STOP_EXCLUSION = 'idle_stop';
/** Line flag of a stop whose OEE component the computed basis cannot honour, booked as availability (O4). */
export const OEE_COMPONENT_IGNORED = 'oee_component_ignored';

/**
 * Impact `none` (output held) and `fractional` (a derate) are not full stops. A full stop coded `idle` leaves
 * the schedule; coded `performance`, or shorter than the micro-stop threshold, it is a micro-stop; any other
 * component (availability, quality, none) is stopped time.
 */
export function stopTreatment(e: LossEvent, microStop: boolean): StopTreatment {
  if (e.impactMode === 'none' || e.impactMode === 'fractional')
    return 'no_loss';
  if (e.oeeComponent === 'idle') return 'idle';
  if (e.oeeComponent === 'performance' || microStop) return 'micro';
  return 'stop';
}

/** A stop that names a component explicitly: a reason, a weighted split or a classification entry. */
function coded(e: LossEvent): boolean {
  return (
    e.reasonCodeId !== null ||
    (e.reasonWeights?.length ?? 0) > 0 ||
    e.componentCoded === true
  );
}

/**
 * A stop booked as availability although its component says otherwise: `quality` (a stop loses time, not
 * good output), or `none` set explicitly (D-P5-6: an uncoded stop's `none` is the column default, no flag).
 */
export function componentIgnored(e: LossEvent): boolean {
  if (e.oeeComponent === 'quality') return true;
  return e.oeeComponent === 'none' && coded(e);
}
