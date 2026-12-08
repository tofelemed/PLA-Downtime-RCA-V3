/**
 * Extruder1's totaliser and run state over the October journey days, as the test weeks publish them (P4 pre-flight
 * ruling, P5 5.15): one sample per minute, the counter rising at each day's declared actual ÷ its running minutes and
 * flat while the line is stopped, the state STOP during every Extruder1 stop and the DRY1 stop (no powder reaches it).
 * The counter ends below the 1 Nov reading of the test weeks, so it never looks like a reset.
 */
import {
  CounterSample,
  counterSamples,
  measurementMessages,
  minuteOutputOf,
} from '../test-weeks/measurements';
import { GatewayMessage, TOPICS } from '../test-weeks/publisher';
import {
  StateSample,
  stateMessages,
  stateSamples,
} from '../test-weeks/state-samples';
import {
  extruderIdleStops,
  JOURNEY_DAYS,
  JOURNEY_PLA,
  JOURNEY_WINDOW,
  journeyWindowOf,
} from './journey-schedule';

/** Totaliser reading at 28 Oct 06:00 Tehran (illustrative; the 1 Nov reading is 182 000 t). */
export const JOURNEY_COUNTER_START_T = 181_000;

export function journeyCounterSamples(): CounterSample[] {
  const declared = JOURNEY_DAYS.map((date) => ({
    window: journeyWindowOf(date),
    actual: JOURNEY_PLA[date].actual,
  }));
  const output = minuteOutputOf(declared, extruderIdleStops());
  return counterSamples(JOURNEY_WINDOW, output, JOURNEY_COUNTER_START_T);
}

export function journeyStateSamples(): StateSample[] {
  return stateSamples(JOURNEY_WINDOW, extruderIdleStops());
}

/** Totaliser then run state, on Extruder1's measurement topic. */
export function journeyMeasurementMessages(at: Date): GatewayMessage[] {
  return [
    ...measurementMessages(journeyCounterSamples(), at),
    ...stateMessages(journeyStateSamples(), at),
  ].map((payload) => ({ topic: TOPICS.measurement('Extruder1'), payload }));
}
