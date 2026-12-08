import { validateGatewayPayload } from '../../../src/intake/adapters/mqtt/gateway/contract/gateway-validator';
import { stateTimeline } from '../../../src/domain/reliability/unit-state';
import { STATE_MAPPING, STATE_POINT } from '../train-catalog-setup';
import { counterSamples, measurementMessages } from './measurements';
import { TOPICS } from './publisher';
import { EXTRUDER_IDLE_STOPS, WINDOW } from './schedule';
import { stateMessages, stateSamples } from './state-samples';
import { weekMessages } from './week-intake';

const at = new Date('2026-12-08T00:00:00Z');
/** Extruder1 makes nothing during its own stops and every POLY1 / DRY1 stop (7.7e): their union, merged and sorted. */
const IDLE_SPANS = EXTRUDER_IDLE_STOPS.map((s) => ({
  start: Date.parse(s.start),
  end: Date.parse(s.end),
}))
  .sort((a, b) => a.start - b.start)
  .reduce<Array<{ start: number; end: number }>>((spans, s) => {
    const last = spans[spans.length - 1];
    if (last && s.start <= last.end) last.end = Math.max(last.end, s.end);
    else spans.push({ ...s });
    return spans;
  }, []);
const iso = (ms: number) => new Date(ms).toISOString();

describe('test-weeks Extruder1 run state (P5 5.15 seed ruling)', () => {
  const samples = stateSamples(WINDOW);
  const valueAt = (instant: string) =>
    samples.find((s) => s.timestamp === new Date(instant).toISOString())?.value;

  it('has one sample per minute over the window, both ends included', () => {
    const minutes =
      (Date.parse(WINDOW.to) - Date.parse(WINDOW.from)) / 60_000 + 1;
    expect(samples).toHaveLength(minutes);
    expect(samples[0].timestamp).toBe(new Date(WINDOW.from).toISOString());
    expect(samples[samples.length - 1].timestamp).toBe(
      new Date(WINDOW.to).toISOString(),
    );
  });

  it('is STOP during every Extruder1 stop and every POLY1 / DRY1 stop (its counter is flat then) and RUN between them (7.7e)', () => {
    expect(EXTRUDER_IDLE_STOPS.some((s) => s.unitCode !== 'Extruder1')).toBe(
      true,
    );
    for (const stop of EXTRUDER_IDLE_STOPS) {
      expect(valueAt(stop.start)).toBe('STOP');
      expect(valueAt(iso(Date.parse(stop.end) - 60_000))).toBe('STOP');
    }
    for (const span of IDLE_SPANS) expect(valueAt(iso(span.end))).toBe('RUN');
    const stopMinutes = IDLE_SPANS.reduce(
      (sum, s) => sum + (s.end - s.start) / 60_000,
      0,
    );
    expect(samples.filter((s) => s.value === 'STOP')).toHaveLength(stopMinutes);
  });

  it('the messages are valid contract 1.0 measurements on the state point with their own event ids', () => {
    const messages = stateMessages(samples, at);
    messages.forEach((m) =>
      expect(validateGatewayPayload('measurement', m)).toEqual([]),
    );
    const points = new Set(
      messages.flatMap((m) =>
        (m.samples as Array<{ point: string; uom: unknown }>).map(
          (s) => `${s.point}|${String(s.uom)}`,
        ),
      ),
    );
    expect([...points]).toEqual([`${STATE_POINT}|null`]);
    const counterIds = measurementMessages(counterSamples(WINDOW), at).map(
      (m) => m.event_id,
    );
    const ids = messages.map((m) => m.event_id as string);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.some((id) => counterIds.includes(id))).toBe(false);
    expect(ids[0]).toBe('MRN-HDPE-EXT1-STATE-20261101T023000Z');
  });

  it('under the seeded heartbeat mapping no second of the window is unknown', () => {
    const timeline = stateTimeline(
      samples.map((s) => ({
        at: new Date(s.timestamp),
        value: s.value,
        quality: 'good' as const,
      })),
      {
        rules: STATE_MAPPING.rules,
        expectedIntervalSeconds: STATE_MAPPING.expectedIntervalSeconds,
        jitterSeconds: STATE_MAPPING.jitterSeconds,
        staleAfterIntervals: STATE_MAPPING.staleAfterIntervals,
        heartbeat: STATE_MAPPING.isHeartbeat,
        acceptUncertain: false,
      },
      { start: new Date(WINDOW.from), end: new Date(WINDOW.to) },
    );
    expect(timeline.filter((s) => s.state === 'unknown')).toEqual([]);
    const stopped = timeline.filter((s) => s.state === 'internal_stop');
    expect(stopped).toHaveLength(IDLE_SPANS.length);
    stopped.forEach((segment, i) => {
      expect(segment.start.toISOString()).toBe(iso(IDLE_SPANS[i].start));
      expect(segment.end.toISOString()).toBe(iso(IDLE_SPANS[i].end));
    });
  });

  it('the week publishes the state batches on the Extruder1 measurement topic before the stops', () => {
    const messages = weekMessages(at);
    const firstStop = messages.findIndex((m) => m.topic === TOPICS.downtime);
    const stateIdx = messages
      .map((m, i) => ({ m, i }))
      .filter(({ m }) =>
        String(m.payload.event_id).startsWith('MRN-HDPE-EXT1-STATE-'),
      );
    expect(stateIdx).toHaveLength(stateMessages(samples, at).length);
    stateIdx.forEach(({ m, i }) => {
      expect(m.topic).toBe(TOPICS.measurement('Extruder1'));
      expect(i).toBeLessThan(firstStop);
    });
  });
});
