/**
 * P5 5.15 seed ruling (controller, 8 Dec): Extruder1's run state over the test weeks as `measurement` messages
 * (06 §3.3, digital set RUNSTOP), so its state mapping sees known time and OEE is not all unknown (D08). One heartbeat
 * sample per minute on the same minute boundaries as the totaliser: STOP from each Extruder1 gateway stop's start to
 * its end and during every POLY1 / DRY1 stop (no powder reaches it, its counter is flat; 7.7e), RUN otherwise. The
 * stop events keep their reasons and classes; the state only says whether the unit ran.
 */
import { STATE_POINT } from '../train-catalog-setup';
import { SAMPLES_PER_MESSAGE } from './measurements';
import { SCHEMA_VERSION } from './messages';
import { EXTRUDER_IDLE_STOPS, IdleSpan, Window } from './schedule';

const MINUTE_MS = 60_000;

export type RunState = 'RUN' | 'STOP';

export interface StateSample {
  timestamp: string;
  value: RunState;
}

function stoppedAt(ms: number, idle: readonly IdleSpan[]): boolean {
  return idle.some((s) => Date.parse(s.start) <= ms && ms < Date.parse(s.end));
}

/** Run state at every minute boundary of `window`, both ends included: STOP inside `idle` (the test weeks' by default). */
export function stateSamples(
  window: Window,
  idle: readonly IdleSpan[] = EXTRUDER_IDLE_STOPS,
): StateSample[] {
  const samples: StateSample[] = [];
  for (
    let ms = Date.parse(window.from);
    ms <= Date.parse(window.to);
    ms += MINUTE_MS
  ) {
    samples.push({
      timestamp: new Date(ms).toISOString(),
      value: stoppedAt(ms, idle) ? 'STOP' : 'RUN',
    });
  }
  return samples;
}

/** `MRN-HDPE-EXT1-STATE-20261101T023000Z`: the first sample's instant (apart from the totaliser's MEAS ids). */
function stateEventId(first: StateSample): string {
  const stamp = first.timestamp.slice(0, 19).replace(/[-:]/g, '');
  return `MRN-HDPE-EXT1-STATE-${stamp}Z`;
}

/** The samples as `measurement` messages of at most SAMPLES_PER_MESSAGE samples each (digital point: uom null). */
export function stateMessages(
  samples: readonly StateSample[],
  publishedAt: Date,
): Record<string, unknown>[] {
  const messages: Record<string, unknown>[] = [];
  for (let i = 0; i < samples.length; i += SAMPLES_PER_MESSAGE) {
    const batch = samples.slice(i, i + SAMPLES_PER_MESSAGE);
    messages.push({
      schema_version: SCHEMA_VERSION,
      message_type: 'measurement',
      event_id: stateEventId(batch[0]),
      event_revision: 1,
      published_at: publishedAt.toISOString(),
      unit_code: 'Extruder1',
      samples: batch.map((s) => ({
        point: STATE_POINT,
        value: s.value,
        uom: null,
        timestamp: s.timestamp,
        quality: { good: true },
      })),
    });
  }
  return messages;
}
