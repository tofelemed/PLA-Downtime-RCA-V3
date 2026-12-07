/**
 * P4 4.11a (pre-flight ruling, carry from P0 0.3b): Extruder1's tonne totaliser over the test weeks as `measurement`
 * messages (06 §3.3), so the actuals and OEE of every period are measured, not missing. One sample per minute; the
 * counter rises at the window's declared actual ÷ its running minutes and stays flat while Extruder1 is stopped, so
 * each shift's (or fault day's) measured output equals OT's declared actual.
 */
import { COUNTER_POINT } from '../train-catalog-setup';
import { SCHEMA_VERSION } from './messages';
import {
  plaFigures,
  ScheduledStop,
  shiftsOf,
  STOPS,
  TEST_DAYS,
  Window,
  windowOf,
} from './schedule';

const MINUTE_MS = 60_000;
/** Totaliser reading at the start of 1 Nov 06:00 Tehran (illustrative). */
export const COUNTER_START_T = 182_000;
/** 8 h of minute samples per message (the contract allows 500). */
export const SAMPLES_PER_MESSAGE = 480;

export interface CounterSample {
  timestamp: string;
  value: number;
}

const round3 = (value: number) => Math.round(value * 1000) / 1000;

const EXTRUDER_STOPS: readonly ScheduledStop[] = STOPS.filter(
  (s) => s.unitCode === 'Extruder1',
);

function stoppedAt(ms: number): boolean {
  return EXTRUDER_STOPS.some(
    (s) => Date.parse(s.start) <= ms && ms < Date.parse(s.end),
  );
}

/** The running minutes of a window (minute starts outside every Extruder1 stop). */
function runningMinutes(window: Window): number[] {
  const minutes: number[] = [];
  for (
    let ms = Date.parse(window.from);
    ms < Date.parse(window.to);
    ms += MINUTE_MS
  ) {
    if (!stoppedAt(ms)) minutes.push(ms);
  }
  return minutes;
}

/** Tonnes produced in each running minute, keyed by the minute's start. */
function minuteOutput(): Map<number, number> {
  const output = new Map<number, number>();
  for (const date of TEST_DAYS) {
    for (const shift of shiftsOf(date)) {
      const running = runningMinutes(windowOf(date, shift));
      const perMinute = plaFigures(date, shift).actual / running.length;
      running.forEach((ms) => output.set(ms, perMinute));
    }
  }
  return output;
}

/** Totaliser readings at every minute boundary of `window`, both ends included. */
export function counterSamples(window: Window): CounterSample[] {
  const output = minuteOutput();
  const samples: CounterSample[] = [];
  let total = COUNTER_START_T;
  for (
    let ms = Date.parse(window.from);
    ms <= Date.parse(window.to);
    ms += MINUTE_MS
  ) {
    samples.push({
      timestamp: new Date(ms).toISOString(),
      value: round3(total),
    });
    total += output.get(ms) ?? 0;
  }
  return samples;
}

/** `MRN-HDPE-EXT1-MEAS-20261101T023000Z`: the first sample's instant. */
function measurementEventId(first: CounterSample): string {
  const stamp = first.timestamp.slice(0, 19).replace(/[-:]/g, '');
  return `MRN-HDPE-EXT1-MEAS-${stamp}Z`;
}

/** The samples as `measurement` messages of at most SAMPLES_PER_MESSAGE samples each. */
export function measurementMessages(
  samples: readonly CounterSample[],
  publishedAt: Date,
): Record<string, unknown>[] {
  const messages: Record<string, unknown>[] = [];
  for (let i = 0; i < samples.length; i += SAMPLES_PER_MESSAGE) {
    const batch = samples.slice(i, i + SAMPLES_PER_MESSAGE);
    messages.push({
      schema_version: SCHEMA_VERSION,
      message_type: 'measurement',
      event_id: measurementEventId(batch[0]),
      event_revision: 1,
      published_at: publishedAt.toISOString(),
      unit_code: 'Extruder1',
      samples: batch.map((s) => ({
        point: COUNTER_POINT,
        value: s.value,
        uom: 't',
        timestamp: s.timestamp,
        quality: { good: true },
      })),
    });
  }
  return messages;
}
