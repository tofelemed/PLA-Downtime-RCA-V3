import { Dec, ZERO } from '../actuals/decimal';
import type { LossEvent } from '../accounting/loss-event.types';
import {
  MicroStopPolicy,
  microStopThresholdOf,
} from '../accounting/micro-stop-threshold';
import { unionSeconds } from '../time/interval-algebra';
import { netOfUnknown } from '../kpi/unknown-time';

export {
  STOP_CANDIDATE_SQL,
  STOP_OCCURRENCE_SQL,
  UNPLANNED_STOP_SQL,
} from './stop-definition-sql';

/**
 * D-P7-4 (D10, D14): one stop, one unplanned stop, one failure and one MTBF exposure for the coding gate, the
 * coded ratio, reminders, MTBF and the RCA triggers. The only plant parameter is the micro-stop threshold of the
 * approved `oee_policy` (OD2); the failure rule is ISO 14224 / IEC 60050-192, fixed here and stated on screen.
 */

/** Downtime impact that does not stop the unit: standby (`none`) and derates (`fractional`, SME Q5). */
const NOT_STOPPING: ReadonlySet<string> = new Set(['none', 'fractional']);
/** Schedule classes of an unplanned stop: `unknown` is "not classified yet" (the MQTT default). */
const UNPLANNED_CLASSES: ReadonlySet<string> = new Set([
  'unplanned',
  'unknown',
]);
/** SME D8: severities of a functional failure; `incipient` is a finding, not a failure. */
const FUNCTIONAL_SEVERITIES: ReadonlySet<string> = new Set([
  'critical',
  'degraded',
]);

/** A downtime event with stopping impact (any schedule class). */
export function isStopEvent(
  e: Pick<LossEvent, 'physicalType' | 'impactMode'>,
): boolean {
  return e.physicalType === 'downtime' && !NOT_STOPPING.has(e.impactMode);
}

export function isUnplannedClass(scheduleClass: string): boolean {
  return UNPLANNED_CLASSES.has(scheduleClass);
}

/** A stop classed unplanned or not classified; without `impactMode` the impact is not checked. */
export function isUnplannedStop(e: {
  physicalType: string;
  scheduleClass: string;
  impactMode?: string;
}): boolean {
  if (e.physicalType !== 'downtime' || !isUnplannedClass(e.scheduleClass))
    return false;
  return e.impactMode === undefined || !NOT_STOPPING.has(e.impactMode);
}

/**
 * D13 functional failure, as `failure_events_v`: a `FailureWO` event, or an unplanned / not classified downtime
 * event with a critical / degraded severity, or with a failure mode and no severity yet (an incipient finding is
 * not a failure). ISO 14224: a failure need not stop the unit, so `impactMode` is not checked (a standby or
 * derated failure counts); the stop rules above keep the impact check.
 */
export function isFunctionalFailure(e: {
  eventType: string | null;
  physicalType: string;
  scheduleClass: string;
  failureMode: string | null;
  failureSeverity?: string | null;
  impactMode?: string;
}): boolean {
  if (e.eventType === 'FailureWO') return true;
  if (e.physicalType !== 'downtime' || !isUnplannedClass(e.scheduleClass))
    return false;
  const severity = e.failureSeverity ?? null;
  if (severity !== null) return FUNCTIONAL_SEVERITIES.has(severity);
  return Boolean(e.failureMode?.trim());
}

/**
 * The occurrence is a stop, not a micro-stop: the union of its stopping events (open ones to `asOf`) lasts at
 * least `microStopThresholdOf` (trips and functional failures 0, asset class, else the unit's). Without an
 * approved policy (`null`) every occurrence is a stop (OD7: no code-default threshold).
 */
export function isStopOccurrence(
  events: readonly LossEvent[],
  policy: MicroStopPolicy | null,
  asOf: Date,
): boolean {
  const stopping = events.filter(isStopEvent);
  if (stopping.length === 0) return false;
  if (policy === null) return true;
  const seconds = unionSeconds(
    stopping.flatMap((e) => {
      const end = e.end ?? asOf;
      return end > e.start ? [{ start: e.start, end }] : [];
    }),
  );
  return seconds >= microStopThresholdOf(stopping, policy);
}

/**
 * D10: MTBF exposure = scheduled seconds minus the allocated stop seconds (each second once, every class), net of
 * unknown state time where a state timeline exists (D08). Micro-stops and derates are operating time: callers never
 * pass them in `stopSeconds`.
 */
export function mtbfExposure(input: {
  scheduledSeconds: Dec;
  stopSeconds: Dec;
  unknownSeconds?: Dec;
}): Dec {
  const terms = netOfUnknown(
    { scheduled: input.scheduledSeconds, stopped: input.stopSeconds },
    input.unknownSeconds ?? ZERO,
  );
  return Dec.max(ZERO, terms.scheduled.minus(terms.stopped));
}
