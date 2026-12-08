import {
  distributeOutputEvents,
  PeriodOutputEvent,
  StoppedSpan,
} from './output-distribution';
import { SourceCandidate, Window } from './period-actuals.types';

/**
 * The `manual` candidate (3.9, I06): output events people entered (`sourceKind 'manual'`), booked like
 * any output event (`distributeOutputEvents`: latest revision, spanning events split or flagged). Used
 * when a version names `manual` as its primary source — an explicit override, never an automatic
 * fallback. No manual output in the window → not available. `pi_output_ef` reads only PI-delivered
 * output (5.10, I04), so a manual and a PI event for the same hour never count twice.
 */
export function manualCandidate(
  events: readonly PeriodOutputEvent[],
  window: Window,
  allowEstimate: boolean,
  stops: readonly StoppedSpan[],
): SourceCandidate {
  const manual = events.filter((event) => event.sourceKind === 'manual');
  return {
    ...distributeOutputEvents(manual, window, allowEstimate, stops),
    source: 'manual',
    label: 'manual',
    method: 'output_events',
  };
}
