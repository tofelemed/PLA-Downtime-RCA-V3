import { validateGatewayPayload } from '../../../src/intake/adapters/mqtt/gateway/contract/gateway-validator';
import { COUNTER_START_T } from '../test-weeks/measurements';
import { TOPICS } from '../test-weeks/publisher';
import {
  journeyCounterSamples,
  journeyMeasurementMessages,
  journeyStateSamples,
} from './journey-measurements';
import {
  extruderIdleStops,
  JOURNEY_PLA,
  JOURNEY_WINDOW,
  journeyStop,
  journeyWindowOf,
} from './journey-schedule';

const at = new Date('2026-12-08T14:00:00Z');
const iso = (instant: string) => new Date(instant).toISOString();

describe('journey days Extruder1 totaliser and run state (P5 5.15: OEE needs known time)', () => {
  it('the run state is STOP in every Extruder1 stop and in the DRY1 stop (no powder reaches it), RUN otherwise', () => {
    const samples = journeyStateSamples();
    const valueAt = (instant: string) =>
      samples.find((s) => s.timestamp === iso(instant))?.value;
    expect(samples[0].timestamp).toBe(iso(JOURNEY_WINDOW.from));
    expect(samples[samples.length - 1].timestamp).toBe(iso(JOURNEY_WINDOW.to));
    for (const stop of extruderIdleStops())
      expect(valueAt(stop.start)).toBe('STOP');
    expect(valueAt(journeyStop('DRYER').end)).toBe('RUN');
    expect(valueAt(journeyStop('GEARBOX').end)).toBe('RUN');
    expect(samples.filter((s) => s.value === 'STOP')).toHaveLength(75 + 89);
  });

  it('the totaliser rises by each day’s declared actual, stays flat while the line is stopped and ends below the 1 Nov reading', () => {
    const samples = journeyCounterSamples();
    const reading = (instant: string) =>
      samples.find((s) => s.timestamp === iso(instant))?.value ?? NaN;
    for (const date of ['2026-10-28', '2026-10-29'] as const) {
      const day = journeyWindowOf(date);
      expect(reading(day.to) - reading(day.from)).toBeCloseTo(
        JOURNEY_PLA[date].actual,
        2,
      );
    }
    const dryer = journeyStop('DRYER');
    expect(reading(dryer.end)).toBe(reading(dryer.start));
    expect(samples[samples.length - 1].value).toBeLessThan(COUNTER_START_T);
  });

  it('publishes valid contract 1.0 measurements on Extruder1’s topic with ids of their own', () => {
    const messages = journeyMeasurementMessages(at);
    expect(
      messages.every((m) => m.topic === TOPICS.measurement('Extruder1')),
    ).toBe(true);
    messages.forEach((m) =>
      expect(validateGatewayPayload('measurement', m.payload)).toEqual([]),
    );
    const ids = messages.map((m) => String(m.payload.event_id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids[0]).toBe('MRN-HDPE-EXT1-MEAS-20261028T023000Z');
    expect(ids).toContain('MRN-HDPE-EXT1-STATE-20261028T023000Z');
  });
});
